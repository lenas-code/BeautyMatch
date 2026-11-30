import { sql, send } from "./_shared.js";

function safeUrl(v: string) {
  try {
    const u = new URL(v);
    if (u.protocol !== "https:" || u.username || u.password) return null;
    const h = u.hostname.toLowerCase();
    if (h === "localhost" || h.endsWith(".local") || /^127\.|^10\.|^192\.168\.|^169\.254\.|^172\.(1[6-9]|2\d|3[01])\./.test(h)) return null;
    return u;
  } catch { return null; }
}

function priceFrom(html: string) {
  const metas = [
    /<meta[^>]+(?:property|name)=["'](?:product:price:amount|og:price:amount|price)["'][^>]+content=["']([^"']+)["']/i,
    /<meta[^>]+content=["']([^"']+)["'][^>]+(?:property|name)=["'](?:product:price:amount|og:price:amount|price)["']/i,
  ];
  for (const re of metas) {
    const m = html.match(re);
    if (m) { const n = Number(m[1].replace(",", ".")); if (n > 0 && n < 100000) return n; }
  }
  const scripts = html.match(/<script[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi) || [];
  for (const s of scripts) {
    try {
      const d = JSON.parse(s.replace(/^<script[^>]*>/i, "").replace(/<\/script>$/i, ""));
      const stack = [d];
      while (stack.length) {
        const o: any = stack.pop();
        if (!o || typeof o !== "object") continue;
        if (o.offers) for (const offer of Array.isArray(o.offers) ? o.offers : [o.offers]) {
          const n = Number(offer.price || offer.lowPrice || offer.priceSpecification?.price);
          if (n > 0 && n < 100000) return n;
        }
        for (const x of Object.values(o)) if (typeof x === "object") stack.push(x);
      }
    } catch {}
  }
  const fallback = html.match(/"price"\s*:\s*"?([0-9]+(?:[.,][0-9]{1,2})?)"?/i);
  if (fallback) { const n = Number(fallback[1].replace(",", ".")); if (n > 0 && n < 100000) return n; }
  return null;
}

async function readPrice(start: URL) {
  let u = start;
  for (let i = 0; i < 4; i++) {
    const r = await fetch(u.href, { headers: { "User-Agent": "BeautyMatchPriceMonitor/1.0", "Accept": "text/html,application/xhtml+xml" }, redirect: "manual", signal: AbortSignal.timeout(6500) });
    if (r.status >= 300 && r.status < 400) {
      const location = r.headers.get("location");
      if (!location) return null;
      const next = safeUrl(new URL(location, u).href);
      if (!next) return null;
      u = next; continue;
    }
    if (!r.ok) return null;
    const html = (await r.text()).slice(0, 1200000);
    return { price: priceFrom(html), url: u.href };
  }
  return null;
}

async function processProduct(p: any, rates: Record<string, number>) {
  const u = safeUrl(p.product_url);
  if (!u) return { checked: false, changed: false, failed: true, notifications: 0 };
  try {
    const result = await readPrice(u);
    if (!result || result.price === null) return { checked: false, changed: false, failed: true, notifications: 0 };
    const price = result.price, old = p.current_price == null ? null : Number(p.current_price), currency = String(p.currency || "USD").toUpperCase();
    await sql.query("INSERT INTO product_price_history(product_id,retailer,price,currency,source_url,observed_at) VALUES($1,$2,$3,$4,$5,now())", [p.id, p.retailer, price, currency, result.url]);
    await sql.query("UPDATE products SET current_price=$1,price_verified_at=now(),updated_at=now() WHERE id=$2", [price, p.id]);
    let notifications = 0;
    const alerts = await sql.query("SELECT id,user_id,alert_type,target_price,last_triggered_at FROM user_price_alerts WHERE product_id=$1 AND is_active=true", [p.id]);
    const priceBRL = currency === "BRL" ? price : (rates[currency] ? price * rates[currency] : null);
    for (const a of alerts) {
      const drop = a.alert_type === "price_drop" && old !== null && price < old;
      const target = a.alert_type === "target_price" && a.target_price !== null && priceBRL !== null && priceBRL <= Number(a.target_price);
      if (!drop && !target) continue;
      const last = a.last_triggered_at ? new Date(a.last_triggered_at).getTime() : 0;
      if (last && Date.now() - last < 24 * 60 * 60 * 1000) continue;
      const title = target ? "Preço-alvo alcançado" : "Preço baixou";
      const body = target
        ? "Agora " + priceBRL!.toLocaleString("pt-BR", { style: "currency", currency: "BRL" }) + ", abaixo do alvo de " + Number(a.target_price).toLocaleString("pt-BR", { style: "currency", currency: "BRL" }) + "."
        : "Preço atualizado: " + price.toFixed(2) + " " + currency + ".";
      await sql.query("INSERT INTO user_notifications(user_id,product_id,title,body,payload) VALUES($1,$2,$3,$4,$5::jsonb)", [a.user_id, p.id, title, body, JSON.stringify({ price, currency, source: result.url })]);
      await sql.query("UPDATE user_price_alerts SET last_triggered_at=now() WHERE id=$1", [a.id]);
      notifications++;
    }
    return { checked: true, changed: old === null || old !== price, failed: false, notifications };
  } catch {
    return { checked: false, changed: false, failed: true, notifications: 0 };
  }
}

export default async function handler(req: any, res: any) {
  const secret = process.env.CRON_SECRET;
  if (!secret || req.headers.authorization !== "Bearer " + secret) return send(res, 401, { error: "Unauthorized" });
  try {
    await sql.query("CREATE TABLE IF NOT EXISTS public.price_monitor_runs(id bigserial PRIMARY KEY,checked integer NOT NULL DEFAULT 0,changed integer NOT NULL DEFAULT 0,failed integer NOT NULL DEFAULT 0,notifications integer NOT NULL DEFAULT 0,started_at timestamptz NOT NULL DEFAULT now(),finished_at timestamptz NOT NULL DEFAULT now())");
    const products = await sql.query("SELECT DISTINCT p.id,p.product_url,p.current_price,p.currency,p.retailer FROM products p JOIN user_price_alerts a ON a.product_id=p.id AND a.is_active=true WHERE p.product_url LIKE 'https://%' ORDER BY p.price_verified_at ASC NULLS FIRST,p.updated_at ASC LIMIT 100");
    let rates: Record<string, number> = { BRL: 1 };
    try {
      const fx = await fetch("https://open.er-api.com/v6/latest/BRL", { signal: AbortSignal.timeout(8000) });
      if (fx.ok) {
        const data = await fx.json();
        for (const [currency, rate] of Object.entries(data?.rates || {})) {
          const numeric = Number(rate);
          if (numeric > 0) rates[currency] = 1 / numeric;
        }
      }
    } catch {}
    let checked = 0, changed = 0, failed = 0, notifications = 0;
    for (let i = 0; i < products.length; i += 16) {
      const batch = await Promise.all(products.slice(i, i + 16).map((p: any) => processProduct(p, rates)));
      for (const r of batch) { checked += Number(r.checked); changed += Number(r.changed); failed += Number(r.failed); notifications += r.notifications; }
    }
    await sql.query("INSERT INTO public.price_monitor_runs(checked,changed,failed,notifications,started_at,finished_at) VALUES($1,$2,$3,$4,now()-interval '1 minute',now())", [checked, changed, failed, notifications]);
    return send(res, 200, { ok: true, checked, changed, failed, notifications, checkedAt: new Date().toISOString(), activeProducts: products.length });
  } catch (e: any) {
    return send(res, 500, { error: "Price check failed", detail: e.message });
  }
}

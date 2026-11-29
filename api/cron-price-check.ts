import { sql, send } from "./_shared.js";
function safeUrl(value:string){
 try{const u=new URL(value);if(u.protocol!=="https:"||u.username||u.password)return null;
 const host=u.hostname.toLowerCase();if(host==="localhost"||host.endsWith(".localhost")||host.endsWith(".local")||/^127\.|^10\.|^192\.168\.|^169\.254\.|^172\.(1[6-9]|2\d|3[01])\./.test(host)||host==="::1")return null;return u;}catch{return null;}
}
function extractPrice(html:string){
 const patterns=[/"price"\s*:\s*"?([0-9]+(?:[.,][0-9]{1,2})?)"?/i,/<meta[^>]+(?:property|name)=["'](?:product:price:amount|price|twitter:data1)["'][^>]+content=["']([^"']+)["']/i,/<meta[^>]+content=["']([^"']+)["'][^>]+(?:property|name)=["'](?:product:price:amount|price)["']/i,/(?:data-price|itemprop=["']price["'][^>]*content)=["']([0-9]+(?:[.,][0-9]{1,2})?)/i];
 for(const p of patterns){const m=html.match(p);if(m){const n=Number(m[1].replace(",", "."));if(Number.isFinite(n)&&n>0&&n<100000)return n;}}
 const jsonld=html.match(/<script[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi)||[];
 for(const s of jsonld){try{const text=s.replace(/^<script[^>]*>/i,"").replace(/<\/script>$/i,"");const data=JSON.parse(text);const stack=[data];while(stack.length){const obj:any=stack.pop();if(!obj||typeof obj!=="object")continue;if(obj.offers){const offers=Array.isArray(obj.offers)?obj.offers:[obj.offers];for(const offer of offers){const price=Number(offer.price||offer.lowPrice||offer.priceSpecification?.price);if(price>0&&price<100000)return price;}}for(const v of Object.values(obj))if(typeof v==="object")stack.push(v);}}catch{}}
 return null;
}
export default async function handler(req:any,res:any){
 const secret=process.env.CRON_SECRET;
 const auth=req.headers.authorization||"";
 if(!secret||auth!=="Bearer "+secret)return send(res,401,{error:"Unauthorized"});
 try{
  const monitored=await sql.query(`SELECT DISTINCT p.id,p.product_url,p.current_price,p.currency,p.retailer FROM public.products p JOIN public.user_price_alerts a ON a.product_id=p.id AND a.is_active=true WHERE p.product_url IS NOT NULL AND p.product_url LIKE 'https://%' LIMIT 80`);
  let checked=0,updated=0,failed=0;
  for(const p of monitored){
   const url=safeUrl(p.product_url);if(!url){failed++;continue;}
   try{
    const response=await fetch(url.toString(),{headers:{"User-Agent":"BeautyMatchPriceMonitor/1.0 (+price tracking; contact site owner)","Accept":"text/html,application/xhtml+xml"},redirect:"follow",signal:AbortSignal.timeout(10000)});
    if(!response.ok){failed++;continue;}
    const html=(await response.text()).slice(0,1_500_000);
    const price=extractPrice(html);if(price===null){failed++;continue;}
    const curr=String(p.currency||"USD");
    await sql.query("INSERT INTO public.product_price_history(product_id,retailer,price,currency,source_url,observed_at) VALUES($1,$2,$3,$4,$5,now())",[p.id,p.retailer,price,curr,url.toString()]);
    if(Number(p.current_price)!==price){await sql.query("UPDATE public.products SET current_price=$1,price_verified_at=now(),updated_at=now() WHERE id=$2",[price,p.id]);updated++;}
    else await sql.query("UPDATE public.products SET price_verified_at=now(),updated_at=now() WHERE id=$1",[p.id]);
    await sql.query("UPDATE public.user_price_alerts SET last_triggered_at=now() WHERE product_id=$1 AND is_active=true AND alert_type='price_drop' AND $2 < COALESCE((SELECT current_price FROM public.products WHERE id=$1),$2)",[p.id,price]);
    checked++;
   }catch{failed++;}
  }
  return send(res,200,{ok:true,checked,updated,failed,checkedAt:new Date().toISOString()});
 }catch(e:any){return send(res,500,{error:"Price check failed",detail:e.message});}
}

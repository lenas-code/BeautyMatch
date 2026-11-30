import { sql, send, requireUser } from "./_shared.js";

export default async function handler(req: any, res: any) {
  if (req.method !== "GET") return send(res, 405, { error: "Método não permitido." });

  // The monitor-status URL is rewritten here to avoid deploying a separate function.
  if (req.query?.action === "monitor") {
    const userId = await requireUser(req, res);
    if (!userId) return;
    try {
      const rows = await sql.query("SELECT checked,changed,failed,notifications,started_at,finished_at FROM public.price_monitor_runs ORDER BY finished_at DESC LIMIT 1");
      return send(res, 200, { lastRun: rows[0] || null });
    } catch {
      return send(res, 200, { lastRun: null });
    }
  }

  try {
    const r = await sql.query("SELECT current_database() AS db, count(*)::int AS table_count FROM information_schema.tables WHERE table_schema IN ('public','neon_auth')");
    return send(res, 200, { ok: true, service: "BeautyMatch API", database: r[0]?.db, tables: Number(r[0]?.table_count || 0) });
  } catch {
    return send(res, 503, { ok: false, service: "BeautyMatch API", database: "unavailable" });
  }
}

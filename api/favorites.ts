import { sql, send, requireUser } from "./_shared.js";

export default async function handler(req: any, res: any) {
  const userId = await requireUser(req, res);
  if (!userId) return;

  try {
    if (req.method === "GET") {
      const rows = await sql.query(`
        SELECT p.id,p.name,p.brand,p.category,p.shade,p.image_url,p.product_url,
               p.retailer,p.current_price,p.currency,p.price_verified_at,p.source,
               COALESCE((SELECT json_agg(json_build_object(
                 'name',v.variant_name,'hex',v.hex_color,'swatchImage',v.swatch_image_url
               ) ORDER BY v.variant_name) FROM public.product_variants v
               WHERE v.product_id=p.id),'[]'::json) AS variants
        FROM public.user_favorites f
        JOIN public.products p ON p.id=f.product_id
        WHERE f.user_id=$1
        ORDER BY f.created_at DESC
      `, [userId]);
      return send(res, 200, { favorites: rows });
    }

    if (req.method === "POST" || req.method === "DELETE") {
      const productId = String(req.body?.productId || req.query?.productId || "");
      if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(productId)) {
        return send(res, 400, { error: "ID do produto inválido." });
      }
      if (req.method === "POST") {
        const exists = await sql.query("SELECT id FROM public.products WHERE id=$1 AND active=true LIMIT 1", [productId]);
        if (!exists.length) return send(res, 404, { error: "Produto não encontrado no catálogo." });
        await sql.query(
          "INSERT INTO public.user_favorites(user_id,product_id) VALUES($1,$2) ON CONFLICT (user_id,product_id) DO NOTHING",
          [userId, productId]
        );
        return send(res, 200, { ok: true, productId });
      }
      await sql.query("DELETE FROM public.user_favorites WHERE user_id=$1 AND product_id=$2", [userId, productId]);
      return send(res, 200, { ok: true, productId });
    }

    return send(res, 405, { error: "Método não permitido." });
  } catch (e: any) {
    console.error("favorites endpoint error", e);
    return send(res, 500, { error: "Erro ao atualizar lista de desejos." });
  }
}

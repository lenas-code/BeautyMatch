import { sql, send, requireUser } from "./_shared.js";
export default async function handler(req: any, res: any) {
  const userId = await requireUser(req,res); if (!userId) return;
  try {
    if (req.method === "GET") {
      const rows = await sql.query(`SELECT p.id,p.name,p.brand,p.category,p.image_url,p.product_url,p.current_price,p.currency FROM public.user_favorites f JOIN public.products p ON p.id=f.product_id WHERE f.user_id=$1 ORDER BY f.created_at DESC`,[userId]);
      return send(res,200,{favorites:rows});
    }
    if (req.method === "POST") {
      const productId=String(req.body?.productId||"");
      if (!/^[0-9a-f-]{36}$/i.test(productId)) return send(res,400,{error:"Produto inválido."});
      await sql.query(`INSERT INTO public.user_favorites(user_id,product_id) VALUES($1,$2) ON CONFLICT DO NOTHING`,[userId,productId]);
      return send(res,200,{ok:true});
    }
    if (req.method === "DELETE") {
      const productId=String(req.query?.productId||req.body?.productId||"");
      if (!/^[0-9a-f-]{36}$/i.test(productId)) return send(res,400,{error:"Produto inválido."});
      await sql.query(`DELETE FROM public.user_favorites WHERE user_id=$1 AND product_id=$2`,[userId,productId]);
      return send(res,200,{ok:true});
    }
    return send(res,405,{error:"Método não permitido."});
  } catch(e:any) { return send(res,500,{error:"Erro ao atualizar favoritos.",detail:e.message}); }
}

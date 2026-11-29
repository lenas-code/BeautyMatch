import { sql, send } from "./_shared";
export default async function handler(req: any, res: any) {
  if (req.method !== "GET") return send(res, 405, { error: "Método não permitido." });
  try {
    const search = String(req.query?.q || "").trim().slice(0, 120);
    const category = String(req.query?.category || "").trim().slice(0, 80);
    const brand = String(req.query?.brand || "").trim().slice(0, 80);
    const page = Math.max(1, Number(req.query?.page) || 1);
    const limit = Math.min(48, Math.max(1, Number(req.query?.limit) || 24));
    const offset = (page - 1) * limit;
    const clauses: string[] = ["active = true"];
    const params: any[] = [];
    if (search) { params.push(`%${search}%`); clauses.push(`(name ILIKE $${params.length} OR brand ILIKE $${params.length} OR category ILIKE $${params.length})`); }
    if (category) { params.push(category); clauses.push(`category = $${params.length}`); }
    if (brand) { params.push(brand); clauses.push(`brand = $${params.length}`); }
    params.push(limit, offset);
    const result = await sql.query(`SELECT id,name,brand,category,shade,image_url,product_url,retailer,current_price,currency,price_verified_at FROM public.products WHERE ${clauses.join(" AND ")} ORDER BY name LIMIT $${params.length-1} OFFSET $${params.length}`,params);
    return send(res,200,{products:result,page,limit});
  } catch(e:any) { return send(res,500,{error:"Não foi possível carregar o catálogo.",detail:e.message}); }
}

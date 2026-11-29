import { sql,send,requireUser } from "./_shared.js";
export default async function handler(req:any,res:any){
 const userId=await requireUser(req,res);if(!userId)return;
 if(req.method!=="GET")return send(res,405,{error:"Método não permitido."});
 try{
  const productId=String(req.query?.productId||"");
  if(productId&&! /^[0-9a-f-]{36}$/i.test(productId))return send(res,400,{error:"Produto inválido."});
  const rows=await sql.query(`SELECT h.product_id,h.price,h.currency,h.retailer,h.source_url,h.observed_at,p.name,p.brand,p.image_url FROM public.product_price_history h JOIN public.products p ON p.id=h.product_id JOIN public.user_price_alerts a ON a.product_id=p.id AND a.user_id=$1 AND a.is_active=true WHERE ($2='' OR h.product_id=$2::uuid) ORDER BY h.observed_at DESC LIMIT 300`,[userId,productId]);
  return send(res,200,{history:rows});
 }catch(e:any){return send(res,500,{error:"Falha ao carregar histórico.",detail:e.message});}
}

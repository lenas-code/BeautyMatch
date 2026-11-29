import { sql, send, requireUser } from "./_shared.js";
export default async function handler(req:any,res:any){
 const userId=await requireUser(req,res);if(!userId)return;
 try{
  if(req.method==="GET"){
   const rows=await sql.query(`SELECT a.id,a.alert_type,a.target_price,a.is_active,a.created_at,p.name,p.brand,p.image_url,p.current_price,p.currency,p.price_verified_at,a.last_triggered_at FROM public.user_price_alerts a JOIN public.products p ON p.id=a.product_id WHERE a.user_id=$1 AND a.is_active=true ORDER BY a.created_at DESC`,[userId]);
   return send(res,200,{alerts:rows});
  }
  if(req.method==="POST"){
   const productId=String(req.body?.productId||"");
   const alertType=String(req.body?.alertType||"price_drop");
   const target=req.body?.targetPrice==null?null:Number(req.body.targetPrice);
   if(!/^[0-9a-f-]{36}$/i.test(productId)||!["price_drop","target_price"].includes(alertType)||(target!==null&&(!Number.isFinite(target)||target<=0))||(alertType==="target_price"&&target===null))return send(res,400,{error:"Dados inválidos."}); const product=await sql.query("SELECT product_url,current_price,currency,retailer,name FROM public.products WHERE id=$1 AND active=true",[productId]);if(!product[0]?.product_url)return send(res,400,{error:"Este produto não tem uma página de preço para monitorar."});
   const rows=await sql.query(`INSERT INTO public.user_price_alerts(user_id,product_id,alert_type,target_price) VALUES($1,$2,$3,$4) ON CONFLICT(user_id,product_id,alert_type) DO UPDATE SET target_price=EXCLUDED.target_price,is_active=true,last_triggered_at=NULL RETURNING id`,[userId,productId,alertType,target]);
   if(product[0].current_price!==null){await sql.query("INSERT INTO public.product_price_history(product_id,retailer,price,currency,source_url,observed_at) SELECT $1,$2,$3,$4,$5,now() WHERE NOT EXISTS(SELECT 1 FROM public.product_price_history WHERE product_id=$1)",[productId,product[0].retailer,product[0].current_price,product[0].currency||"USD",product[0].product_url]);} return send(res,200,{alert:rows[0]});
  }
  if(req.method==="DELETE"){
   const alertId=String(req.query?.id||"");
   if(!/^[0-9a-f-]{36}$/i.test(alertId))return send(res,400,{error:"Alerta inválido."});
   await sql.query(`UPDATE public.user_price_alerts SET is_active=false WHERE id=$1 AND user_id=$2`,[alertId,userId]);
   return send(res,200,{ok:true});
  }
  return send(res,405,{error:"Método não permitido."});
 }catch(e:any){return send(res,500,{error:"Erro nos alertas.",detail:e.message});}
}

import { sql, send, requireUser } from "./_shared.js";
export default async function handler(req:any,res:any){
 const userId=await requireUser(req,res);if(!userId)return;
 try{
  if(req.method==="GET"){
   const rows=await sql.query("SELECT budget_total,products,updated_at FROM public.user_budgets WHERE user_id=$1",[userId]);
   return send(res,200,{budget:rows[0]||null});
  }
  if(req.method==="PUT"||req.method==="POST"){
   const total=String(req.body?.total??"").slice(0,32);
   const products=Array.isArray(req.body?.products)?req.body.products.slice(0,200):[];
   const rows=await sql.query("INSERT INTO public.user_budgets(user_id,budget_total,products,updated_at) VALUES($1,$2,$3::jsonb,now()) ON CONFLICT(user_id) DO UPDATE SET budget_total=EXCLUDED.budget_total,products=EXCLUDED.products,updated_at=now() RETURNING budget_total,products,updated_at",[userId,total,JSON.stringify(products)]);
   return send(res,200,{budget:rows[0]});
  }
  return send(res,405,{error:"Método não permitido."});
 }catch(e:any){console.error("budget endpoint",e);return send(res,500,{error:"Erro ao sincronizar orçamento."});}
}

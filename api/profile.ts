import { sql, send, requireUser } from "./_shared.js";
export default async function handler(req: any, res: any) {
  const userId=await requireUser(req,res); if(!userId) return;
  try {    if(req.query?.resource==="budget"){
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
    }

    if(req.method==="GET"){
      const rows=await sql.query(`SELECT display_name,skin_tone,undertone,skin_type,preferences FROM public.profiles WHERE id=$1`,[userId]);
      return send(res,200,{profile:rows[0]||null});
    }
    if(req.method==="PATCH"||req.method==="POST"){
      const body=req.body||{};
      const displayName=String(body.display_name||"").slice(0,100)||null;
      const skinTone=String(body.skin_tone||"").slice(0,80)||null;
      const undertone=String(body.undertone||"").slice(0,80)||null;
      const skinType=String(body.skin_type||"").slice(0,80)||null;
      const preferences=body.preferences&&typeof body.preferences==="object"?body.preferences:{};
      const rows=await sql.query(`INSERT INTO public.profiles(id,display_name,skin_tone,undertone,skin_type,preferences,updated_at) VALUES($1,$2,$3,$4,$5,$6,now()) ON CONFLICT(id) DO UPDATE SET display_name=EXCLUDED.display_name,skin_tone=EXCLUDED.skin_tone,undertone=EXCLUDED.undertone,skin_type=EXCLUDED.skin_type,preferences=EXCLUDED.preferences,updated_at=now() RETURNING display_name,skin_tone,undertone,skin_type,preferences`,[userId,displayName,skinTone,undertone,skinType,JSON.stringify(preferences)]);
      return send(res,200,{profile:rows[0]});
    }
    return send(res,405,{error:"Método não permitido."});
  }catch(e:any){return send(res,500,{error:"Erro ao salvar perfil.",detail:e.message});}
}

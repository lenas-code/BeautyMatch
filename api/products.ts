import { sql, send } from "./_shared.js";
async function seedFromOpenMakeupSource(){
 try{
  const upstream=await fetch("https://makeup-api.herokuapp.com/api/v1/products.json",{signal:AbortSignal.timeout(9000)});
  if(!upstream.ok)return 0;
  const items=await upstream.json();
  const list=Array.isArray(items)?items.slice(0,500):[];
  const valid=list.filter((p:any)=>p&&String(p.name||"").trim()&&String(p.image_link||"").trim());
  if(!valid.length)return 0;
  const values:any[]=[];
  const placeholders=valid.map((p:any,i:number)=>{
   const image=String(p.image_link).replace(/^http:\/\//,"https://");
   values.push(String(p.name).trim(),String(p.brand||"").trim()||null,String(p.product_type||p.category||"").trim()||null,image,String(p.product_link||"").trim()||null,Number.isFinite(Number(p.price))&&Number(p.price)>=0?Number(p.price):null,String(p.currency||"USD").trim()||"USD","Open Makeup API");
   const start=i*8+1;
   return `($${start},$${start+1},$${start+2},$${start+3},$${start+4},$${start+5},$${start+6},$${start+7})`;
  });
  await sql.query(`INSERT INTO public.products(name,brand,category,image_url,product_url,current_price,currency,source) VALUES ${placeholders.join(",")} ON CONFLICT DO NOTHING`,values);
  return valid.length;
 }catch{return 0;}
}
export default async function handler(req: any, res: any) {
 if(req.method!=="GET")return send(res,405,{error:"Método não permitido."});
 try{
  const count=await sql.query("SELECT count(*)::int AS n FROM public.products WHERE active=true");
  if(Number(count[0]?.n||0)===0)await seedFromOpenMakeupSource();
  const search=String(req.query?.q||"").trim().slice(0,120);
  const category=String(req.query?.category||"").trim().slice(0,80);
  const brand=String(req.query?.brand||"").trim().slice(0,80);
  const page=Math.max(1,Number(req.query?.page)||1);
  const limit=Math.min(48,Math.max(1,Number(req.query?.limit)||24));
  const offset=(page-1)*limit;
  const clauses=["active=true"];const params:any[]=[];
  if(search){params.push(`%${search}%`);clauses.push(`(name ILIKE $${params.length} OR brand ILIKE $${params.length} OR category ILIKE $${params.length})`);}
  if(category){params.push(category);clauses.push(`category = $${params.length}`);}
  if(brand){params.push(brand);clauses.push(`brand = $${params.length}`);}
  params.push(limit,offset);
  const result=await sql.query(`SELECT DISTINCT ON (lower(name),lower(coalesce(brand,'')),coalesce(product_url,'')) id,name,brand,category,shade,image_url,product_url,retailer,current_price,currency,price_verified_at,source FROM public.products WHERE ${clauses.join(" AND ")} ORDER BY lower(name),lower(coalesce(brand,'')),coalesce(product_url,''),name LIMIT ${params.length-1} OFFSET ${params.length}`,params);
  return send(res,200,{products:result,page,limit,catalogSource:result.length?"Neon database":"empty"});
 }catch(e:any){return send(res,500,{error:"Não foi possível carregar o catálogo.",detail:e.message});}
}

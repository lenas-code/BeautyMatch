import { sql, send } from "./_shared.js";
async function importOpenCatalog(){
 try{
  const upstream=await fetch("https://makeup-api.herokuapp.com/api/v1/products.json",{signal:AbortSignal.timeout(18000)});if(!upstream.ok)return {added:0,variants:0};
  const items=await upstream.json(),unique=new Map<string,any>();
  for(const p of Array.isArray(items)?items:[]){const n=String(p?.name||"").trim(),b=String(p?.brand||"").trim(),im=String(p?.image_link||"").replace(/^http:\/\//,"https://");if(n&&im)unique.set((n+"|"+b).toLowerCase(),p);}
  const list=Array.from(unique.values()).slice(0,1000),existing=await sql.query("SELECT lower(name)||'|'||lower(coalesce(brand,'')) k FROM products WHERE active=true"),known=new Set(existing.map((x:any)=>x.k)),fresh=list.filter((p:any)=>!known.has((String(p.name).trim()+"|"+String(p.brand||"").trim()).toLowerCase()));let added=0;
  for(let i=0;i<fresh.length;i+=100){const b=fresh.slice(i,i+100),v:any[]=[];const tuples=b.map((p:any,j:number)=>{v.push(p.name,p.brand||null,p.product_type||p.category||null,String(p.image_link||"").replace(/^http:\/\//,"https://"),p.product_link||null,Number(p.price)>0?Number(p.price):null,p.currency||"USD","Open Makeup API");let n=j*8+1;return `($${n},$${n+1},$${n+2},$${n+3},$${n+4},$${n+5},$${n+6},$${n+7})`;});const r=await sql.query(`INSERT INTO products(name,brand,category,image_url,product_url,current_price,currency,source) VALUES ${tuples.join(",")} RETURNING id`,v);added+=r.length;}
  return {added,variants:0};
 }catch(e){console.error("catalog import error",e);return {added:0,variants:0};}
}
export default async function handler(req:any,res:any){
 if(req.method!=="GET")return send(res,405,{error:"Método não permitido."});
 try{
  const c=await sql.query("SELECT count(*)::int n FROM products WHERE active=true");const imported=Number(c[0]?.n||0)<1000?await importOpenCatalog():{added:0,variants:0};
  const q=String(req.query?.q||"").trim().slice(0,100),cat=String(req.query?.category||"").trim().slice(0,80),brand=String(req.query?.brand||"").trim().slice(0,80),page=Math.max(1,Number(req.query?.page)||1),limit=Math.min(100,Math.max(1,Number(req.query?.limit)||48));
  const clauses=["p.active=true","p.image_url IS NOT NULL","p.image_url<>''"],params:any[]=[];if(q){params.push(q);const n=params.length;clauses.push(`(p.name ILIKE '%'||$${n}||'%' OR p.brand ILIKE '%'||$${n}||'%' OR p.category ILIKE '%'||$${n}||'%' OR p.shade ILIKE '%'||$${n}||'%' OR EXISTS(SELECT 1 FROM product_variants v WHERE v.product_id=p.id AND v.variant_name ILIKE '%'||$${n}||'%'))`);}if(cat){params.push(cat);clauses.push(`p.category ILIKE $${params.length}`);}if(brand){params.push(brand);clauses.push(`p.brand ILIKE $${params.length}`);}
  const where=clauses.join(" AND "),products=await sql.query(`SELECT DISTINCT ON(lower(p.name),lower(coalesce(p.brand,'')),coalesce(p.product_url,'')) p.id,p.name,p.brand,p.category,p.shade,p.image_url,p.product_url,p.retailer,p.current_price,p.currency,p.price_verified_at,p.source,COALESCE((SELECT json_agg(json_build_object('name',v.variant_name,'hex',v.hex_color,'swatchImage',v.swatch_image_url) ORDER BY v.variant_name) FROM product_variants v WHERE v.product_id=p.id),'[]'::json) variants FROM products p WHERE ${where} ORDER BY lower(p.name),lower(coalesce(p.brand,'')),coalesce(p.product_url,''),p.name LIMIT ${limit} OFFSET ${(page-1)*limit}`,params);
  const count=await sql.query(`SELECT count(DISTINCT lower(p.name)||'|'||lower(coalesce(p.brand,'')))::int n FROM products p WHERE ${where}`,params),cats=await sql.query("SELECT DISTINCT category FROM products WHERE active=true AND category IS NOT NULL ORDER BY category"),brands=await sql.query("SELECT DISTINCT brand FROM products WHERE active=true AND brand IS NOT NULL ORDER BY brand");
  return send(res,200,{products,page,limit,total:Number(count[0]?.n||0),categories:cats.map((x:any)=>x.category),brands:brands.map((x:any)=>x.brand),catalogSource:"Neon database",imported});
 }catch(e:any){return send(res,500,{error:"Não foi possível carregar o catálogo.",detail:e.message});}
}
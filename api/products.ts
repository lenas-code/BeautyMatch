import { sql, send } from "./_shared.js";

async function importOpenCatalog(){
 try{
  const upstream=await fetch("https://makeup-api.herokuapp.com/api/v1/products.json",{signal:AbortSignal.timeout(18000)});
  if(!upstream.ok)return {added:0,variants:0};
  const items=await upstream.json();
  const unique=new Map<string,any>();
  for(const p of Array.isArray(items)?items:[]){
   const name=String(p?.name||"").trim(),brand=String(p?.brand||"").trim(),image=String(p?.image_link||"").replace(/^http:\/\//,"https://").trim();
   if(!name||!image)continue;
   const key=(name+"|"+brand).toLowerCase();if(!unique.has(key))unique.set(key,p);
  }
  const list=Array.from(unique.values()).slice(0,1000);
  const existing=await sql.query("SELECT lower(name)||'|'||lower(coalesce(brand,'')) AS k FROM products WHERE active=true");
  const known=new Set(existing.map((r:any)=>r.k));
  const newItems=list.filter((p:any)=>!known.has((String(p.name).trim()+"|"+String(p.brand||"").trim()).toLowerCase()));
  let added=0;
  for(let offset=0;offset<newItems.length;offset+=100){
   const batch=newItems.slice(offset,offset+100); const values:any[]=[];
   const tuples=batch.map((p:any,i:number)=>{values.push(String(p.name).trim(),String(p.brand||"").trim()||null,String(p.product_type||p.category||"").trim()||null,String(p.image_link).replace(/^http:\/\//,"https://"),String(p.product_link||"").trim()||null,Number.isFinite(Number(p.price))&&Number(p.price)>0?Number(p.price):null,String(p.currency||"USD").trim()||"USD","Open Makeup API");const n=i*8+1;return `($${n},$${n+1},$${n+2},$${n+3},$${n+4},$${n+5},$${n+6},$${n+7})`;});
   const inserted=await sql.query(`INSERT INTO products(name,brand,category,image_url,product_url,current_price,currency,source) VALUES ${tuples.join(",")} RETURNING id`,values);added+=inserted.length;
  }
  const variantRows:any[]=[];
  for(const p of list){
   const colors=Array.isArray(p.product_colors)?p.product_colors:[];
   for(const color of colors){
    const colorName=String(color?.colour_name||color?.color_name||color?.name||"").trim();
    const hex=String(color?.hex_value||color?.hex||"").trim();
    if(colorName||hex)variantRows.push([String(p.name).trim(),String(p.brand||"").trim(),colorName||hex,hex]);
   }
  }
  let variants=0;
  for(let offset=0;offset<variantRows.length;offset+=150){
   const batch=variantRows.slice(offset,offset+150); const vals:any[]=[];
   const tuples=batch.map((row:any[],i:number)=>{vals.push(...row);const n=i*4+1;return `($${n},$${n+1},$${n+2},$${n+3})`;});
   const rows=await sql.query(`WITH incoming(name,brand,variant,hex) AS (VALUES ${tuples.join(",")}), matched AS (SELECT p.id,i.variant,i.hex FROM incoming i JOIN products p ON lower(p.name)=lower(i.name) AND lower(coalesce(p.brand,''))=lower(coalesce(i.brand,'')) WHERE p.active=true) INSERT INTO product_variants(product_id,variant_name,hex_color) SELECT DISTINCT ON(id,variant) id,variant,hex FROM matched WHERE variant<>'' ON CONFLICT(product_id,variant_name) DO NOTHING RETURNING id`,vals);variants+=rows.length;
  }
  return {added,variants};
 }catch(error){console.error('catalog import failed',error);return {added:0,variants:0};}
}

export default async function handler(req:any,res:any){
 if(req.method!=="GET")return send(res,405,{error:"Método não permitido."});
 try{
  const count=await sql.query("SELECT count(DISTINCT lower(name)||'|'||lower(coalesce(brand,'')))::int AS n FROM products WHERE active=true");
  let imported={added:0,variants:0};if(Number(count[0]?.n||0)<1000)imported=await importOpenCatalog();
  const search=String(req.query?.q||"").trim().slice(0,120),category=String(req.query?.category||"").trim().slice(0,80),brand=String(req.query?.brand||"").trim().slice(0,80);
  const page=Math.max(1,Number(req.query?.page)||1),limit=Math.min(1000,Math.max(1,Number(req.query?.limit)||48)),offset=(page-1)*limit;
  const clauses=["active=true"],params:any[]=[];
  if(search){params.push(`%${search}%`);clauses.push(`(name ILIKE $${params.length} OR brand ILIKE $${params.length} OR category ILIKE $${params.length})`);}
  if(category){params.push(category);clauses.push(`category=$${params.length}`);}
  if(brand){params.push(brand);clauses.push(`brand=$${params.length}`);}
  params.push(limit,offset);
  const result=await sql.query(`SELECT DISTINCT ON (lower(name),lower(coalesce(brand,'')),coalesce(product_url,'')) id,name,brand,category,shade,image_url,product_url,retailer,current_price,currency,price_verified_at,source,COALESCE((SELECT json_agg(json_build_object('name',v.variant_name,'hex',v.hex_color,'swatchImage',v.swatch_image_url) ORDER BY v.variant_name) FROM product_variants v WHERE v.product_id=p.id),'[]'::json) AS variants FROM products p WHERE ${clauses.join(" AND ")} ORDER BY lower(name),lower(coalesce(brand,'')),coalesce(product_url,''),name LIMIT $${params.length-1} OFFSET $${params.length}`,params);
  const total=await sql.query(`SELECT count(DISTINCT lower(name)||'|'||lower(coalesce(brand,'')))::int AS n FROM products WHERE ${clauses.join(" AND ")}`,params.slice(0,-2));
  return send(res,200,{products:result,page,limit,total:Number(total[0]?.n||0),catalogSource:result.length?"Neon database":"empty",imported});
 }catch(e:any){return send(res,500,{error:"Não foi possível carregar o catálogo.",detail:e.message});}
}

import { sql, send } from "./_shared.js";

const reefKey=process.env.REEFAPI_KEY||process.env.REEF_API_KEY||"";
const reefHeaders={"content-type":"application/json",...(reefKey?{"x-api-key":reefKey}:{})};
async function reef(path:string,body:any){
 const r=await fetch("https://api.reefapi.com/sephora/v1/"+path,{method:"POST",headers:reefHeaders,body:JSON.stringify(body),signal:AbortSignal.timeout(60000)});
 const data=await r.json().catch(()=>null);
 if(!r.ok||data?.ok===false)throw new Error(data?.error?.message||data?.error||"Fonte Sephora indisponível");
 return data?.data??data;
}
function pickImage(x:any){return x?.image_url||x?.image||x?.imageUrl||x?.images?.[0]?.url||x?.images?.[0]||x?.product_image||x?.productImage||null;}
function variantsOf(x:any){return x?.variants||x?.skus||x?.variation_list||x?.variationList||x?.product_variations||x?.productVariations||x?.data?.variants||[];}
function nameOf(v:any){return String(v?.variation_value||v?.shade||v?.name||v?.color||v?.variationValue||v?.sku_name||v?.skuName||"").trim();}
function imageOf(v:any){return v?.image_url||v?.image||v?.imageUrl||v?.variant_image||v?.variantImage||v?.images?.[0]?.url||null;}
function hexOf(v:any){return v?.swatch?.hex||v?.hex||v?.hex_value||v?.color_hex||v?.colorHex||null;}
export default async function handler(req:any,res:any){
 if(req.method!=="POST")return send(res,405,{error:"Método não permitido."});
 if(!reefKey)return send(res,503,{error:"Integração Sephora: configure REEFAPI_KEY nas variáveis de ambiente do Vercel (API de terceiros; possui cota gratuita inicial)."});
 try{
  const action=String(req.body?.action||"search");
  if(action==="search"){
   const query=String(req.body?.query||"").trim().slice(0,100);if(!query)return send(res,400,{error:"Digite produto ou marca."});
   const data=await reef("search",{query,max_results:Math.min(20,Math.max(1,Number(req.body?.limit)||12))});
   const rows=Array.isArray(data)?data:(data?.products||data?.results||data?.items||data?.search_results||[]);
   const products=rows.map((p:any)=>({productId:p.product_id||p.id||p.productId,skuId:p.sku_id||p.skuId,name:p.name||p.product_name||p.productName,brand:p.brand||p.brand_name||p.brandName,price:p.price||p.current_price,priceMax:p.price_max||p.priceMax,image:pickImage(p),url:p.url||p.product_url||p.productUrl,variantCount:p.variant_count||p.variantCount,raw:p})).filter((p:any)=>p.productId&&p.name);
   return send(res,200,{products,source:"Sephora via ReefAPI"});
  }
  if(action==="detail"){
   const productId=String(req.body?.productId||"").trim();if(!/^P\d{5,9}$/.test(productId))return send(res,400,{error:"Identificador Sephora inválido."});
   const data=await reef("product_detail",{product_id:productId,include_reviews:false,include_variant_images:true});
   const product=data?.product||data?.product_detail||data;
   const variants=variantsOf(product).map((v:any)=>({name:nameOf(v),sku:v?.sku_id||v?.skuId||v?.sku,image:imageOf(v),swatch: v?.swatch_image||v?.swatchImage||v?.swatch?.image||null,hex:hexOf(v),price:v?.price||v?.current_price,stock:v?.in_stock})).filter((v:any)=>v.name);
   const name=product?.name||product?.product_name||product?.productName||req.body?.name||"Produto Sephora";
   const brand=product?.brand?.name||product?.brand||req.body?.brand||"Sephora";
   const image=pickImage(product)||req.body?.image||null;
   const productUrl=product?.url||product?.product_url||req.body?.url||("https://www.sephora.com/product/"+productId);
   const rows=await sql.query("INSERT INTO products(name,brand,category,shade,image_url,product_url,retailer,current_price,currency,source,active) VALUES($1,$2,$3,NULL,$4,$5,'Sephora',$6,'USD','Sephora / ReefAPI',true) ON CONFLICT DO NOTHING RETURNING id",[name,brand,product?.category||null,image,productUrl,product?.price||req.body?.price||null]);
   let productRow=rows[0];
   if(!productRow){const found=await sql.query("SELECT id FROM products WHERE lower(name)=lower($1) AND lower(coalesce(brand,''))=lower($2) ORDER BY id DESC LIMIT 1",[name,brand]);productRow=found[0];}
   let inserted=0;
   if(productRow?.id&&variants.length){
    for(let i=0;i<variants.length;i+=100){const b=variants.slice(i,i+100),values:any[]=[];const tuples=b.map((v:any,j:number)=>{values.push(productRow.id,v.name,v.hex,v.image||v.swatch);const n=j*4+1;return `($${n},$${n+1},$${n+2},$${n+3})`;});
     const added=await sql.query(`INSERT INTO product_variants(product_id,variant_name,hex_color,swatch_image_url) VALUES ${tuples.join(",")} ON CONFLICT(product_id,variant_name) DO UPDATE SET swatch_image_url=COALESCE(EXCLUDED.swatch_image_url,product_variants.swatch_image_url),hex_color=COALESCE(EXCLUDED.hex_color,product_variants.hex_color) RETURNING id`,values);inserted+=added.length;}
   }
   return send(res,200,{product:{id:productRow?.id,name,brand,image,productUrl},variantsFound:variants.length,variantsImported:inserted,variants:variants.slice(0,80),message:"Importação de tons concluída."});
  }
  return send(res,400,{error:"Ação inválida."});
 }catch(e:any){return send(res,502,{error:"Falha ao consultar Sephora.",detail:e?.message||"Erro desconhecido"});}
}

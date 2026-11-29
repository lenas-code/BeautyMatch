import { sql, send } from "./_shared.js";
const categories=[
 {label:"Bases",keys:["foundation","base","skin tint"]},
 {label:"Corretivos",keys:["concealer","corretivo"]},
 {label:"Pós",keys:["powder","pó","setting"]},
 {label:"Blushes",keys:["blush","rouge"]},
 {label:"Lábios",keys:["lip","batom","gloss"]},
 {label:"Olhos",keys:["eyeshadow","palette","eye shadow"]}
];
function rgb(hex:string){const s=hex.replace("#","");return [parseInt(s.slice(0,2),16),parseInt(s.slice(2,4),16),parseInt(s.slice(4,6),16)];}
function distance(a:number[],b:number[]){return Math.sqrt(a.reduce((sum,x,i)=>sum+(x-b[i])**2,0));}
export default async function handler(req:any,res:any){
 if(req.method!=="POST")return send(res,405,{error:"Método não permitido."});
 try{
  const hex=String(req.body?.toneColor||"").trim(),range=String(req.body?.toneRange||"").trim(),undertone=String(req.body?.undertone||"").trim();
  if(!/^#[0-9a-f]{6}$/i.test(hex)||!["Claro","Médio","Escuro"].includes(range)||!["Quente","Frio","Neutro"].includes(undertone))return send(res,400,{error:"Tonalidade inválida."});
  const keys=categories.flatMap(c=>c.keys.map(k=>"%"+k+"%"));
  const rows=await sql.query(`SELECT p.id,p.name,p.brand,p.category,p.shade,p.image_url,p.product_url,p.retailer,p.current_price,p.currency,p.price_verified_at,p.source,COALESCE((SELECT json_agg(json_build_object('name',v.variant_name,'hex',v.hex_color,'swatchImage',v.swatch_image_url) ORDER BY v.variant_name) FROM product_variants v WHERE v.product_id=p.id),'[]'::json) variants FROM products p WHERE p.active=true AND p.image_url IS NOT NULL AND p.image_url<>'' AND (p.name ILIKE ANY($1) OR p.category ILIKE ANY($1)) ORDER BY p.brand,p.name LIMIT 350`,[keys]);
  const target=rgb(hex),targetCode=range==="Claro"?190:range==="Médio"?320:500,undertoneCodes=undertone==="Quente"?["G","W"]:undertone==="Frio"?["B","C","R"]:["N"],scored=rows.map((p:any)=>{const variants=Array.isArray(p.variants)?p.variants:[],distances=variants.filter((v:any)=>/^#[0-9a-f]{6}$/i.test(v.hex||"")).map((v:any)=>distance(target,rgb(v.hex))),score=distances.length?Math.min(...distances):255;return {...p,shadeMatchScore:score};});
  const recommendations=categories.map(c=>({category:c.label,products:scored.filter(p=>c.keys.some(k=>(p.name+" "+p.category+" "+(p.shade||"")).toLowerCase().includes(k))).sort((a,b)=>a.shadeMatchScore-b.shadeMatchScore).slice(0,4)})).filter(c=>c.products.length);
  const products=recommendations.flatMap(c=>c.products).filter((p:any,i:number,arr:any[])=>arr.findIndex(x=>x.id===p.id)===i).slice(0,24);const shadeRecommendations=scored.filter((p:any)=>/huda beauty/i.test(p.brand||"")&&/foundation|base/i.test(p.name||"")).flatMap((p:any)=>p.variants.map((v:any)=>{const m=String(v.name).match(/(\\d{3})\\s*([A-Z])/i);if(!m)return null;const num=Number(m[1]),letter=m[2].toUpperCase(),undertonePenalty=undertoneCodes.includes(letter)?0:letter==="N"&&undertone==="Neutro"?0:120;return {productId:p.id,productName:p.name,shade:v.name,score:Math.abs(num-targetCode)+undertonePenalty};}).filter(Boolean)).sort((a:any,b:any)=>a.score-b.score).slice(0,6);
  return send(res,200,{analysis:{summary:"Estimativa aproximada por amostragem de cor. Luz, câmera e filtros podem alterar o resultado; confirme os tons na luz natural.",productType:"Sugestões de maquiagem",finish:"Acabamento conforme preferência",colors:[hex],keywords:[],toneColor:hex,toneRange:range,undertone,toneName:range+" · subtom "+undertone.toLowerCase()},products,recommendations,shadeRecommendations,matchedKeywords:categories.map(c=>c.label)});
 }catch(e:any){return send(res,500,{error:"Não foi possível buscar recomendações.",detail:e.message});}
}
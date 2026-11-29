import { sql, send, requireUser } from "./_shared.js";
const MAX_BYTES=4_000_000;
export default async function handler(req:any,res:any){
 const userId=await requireUser(req,res);if(!userId)return;
 if(req.method!=="POST")return send(res,405,{error:"Método não permitido."});
 const apiKey=process.env.GEMINI_API_KEY;
 if(!apiKey)return send(res,503,{error:"Análise por IA ainda não configurada. A integração está pronta, falta habilitar a chave do serviço de IA."});
 try{
  const image=String(req.body?.image||"");
  const mime=String(req.body?.mimeType||"image/jpeg");
  if(!["image/jpeg","image/png","image/webp"].includes(mime)||!image||image.length>Math.ceil(MAX_BYTES*1.4))return send(res,400,{error:"Imagem inválida ou maior que 4 MB."});
  const prompt="Analise somente a maquiagem, cores e produtos cosméticos visíveis nesta imagem. Não identifique pessoas, não estime idade, não faça diagnóstico de pele nem inferências pessoais. Retorne JSON com summary (curto em português), productType (tipo de cosmético), colors (até 5 cores), finish (acabamento), keywords (até 8 palavras de busca em português ou inglês). Se a imagem não mostrar maquiagem/produto, diga isso em summary e mantenha campos genéricos.";
  const response=await fetch("https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key="+encodeURIComponent(apiKey),{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({contents:[{parts:[{text:prompt},{inline_data:{mime_type:mime,data:image}}]}],generationConfig:{responseMimeType:"application/json",temperature:0.2}}),signal:AbortSignal.timeout(25000)});
  if(!response.ok){const detail=await response.text();return send(res,502,{error:"A análise visual não respondeu.",detail:detail.slice(0,300)});}
  const result=await response.json();
  const raw=result?.candidates?.[0]?.content?.parts?.[0]?.text||"{}";
  const analysis=JSON.parse(raw);
  const keywords=[analysis.productType,...(analysis.colors||[]),...(analysis.keywords||[]),analysis.finish].filter(Boolean).map((x:string)=>String(x).slice(0,60)).slice(0,15);
  const query=keywords.join(" ");
  const products=await sql.query("SELECT id,name,brand,category,shade,image_url,product_url,retailer,current_price,currency,price_verified_at,source FROM public.products WHERE active=true AND (name ILIKE ANY($1) OR brand ILIKE ANY($1) OR category ILIKE ANY($1) OR shade ILIKE ANY($1)) ORDER BY price_verified_at DESC NULLS LAST LIMIT 24",[keywords.map(k=>"%"+k+"%")]);
  return send(res,200,{analysis,products,matchedKeywords:keywords});
 }catch(e:any){return send(res,500,{error:"Não foi possível analisar a imagem.",detail:e.message});}
}

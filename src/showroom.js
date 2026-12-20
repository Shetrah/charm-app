const TEXT = ['overview','benefits','usage','applications','safety','storage','ingredients','faq','seoTitle','seoDescription'];
function validateShowroom(value) {
 if (!value || typeof value !== 'object' || Array.isArray(value) || Object.keys(value).some(k=>!['translations','media','purposes','related','variantDetails'].includes(k))) throw new Error('invalid_input');
 const out={translations:{},media:[],purposes:[],related:[],variantDetails:{}};
 for(const [lang,fields] of Object.entries(value.translations||{})){
  if(!['en','sw','zh'].includes(lang)||!fields||typeof fields!=='object'||Array.isArray(fields))throw new Error('invalid_input');
  out.translations[lang]={};for(const [key,text] of Object.entries(fields)){if(!TEXT.includes(key)||typeof text!=='string'||text.length>10000)throw new Error('invalid_input');out.translations[lang][key]=text;}
 }
 if(!Array.isArray(value.media||[])||(value.media||[]).length>30)throw new Error('invalid_input');
 out.media=(value.media||[]).map(m=>{if(!m||!['image','video','youtube','guide'].includes(m.type)||typeof m.url!=='string'||m.url.length>2000)throw new Error('invalid_input');const url=new URL(m.url);if(url.protocol!=='https:'||url.username||url.password)throw new Error('invalid_input');if(m.type==='youtube'&&!['www.youtube-nocookie.com','www.youtube.com','youtube.com','youtu.be'].includes(url.hostname))throw new Error('invalid_input');if(typeof m.title!=='string'||m.title.length>200|| (m.variantId!=null&&(!Number.isSafeInteger(m.variantId)||m.variantId<1)))throw new Error('invalid_input');return {type:m.type,url:url.href,title:m.title,variantId:m.variantId||null};});
 if(!Array.isArray(value.purposes||[])||(value.purposes||[]).length>30||(value.purposes||[]).some(x=>typeof x!=='string'||!x.trim()||x.length>100))throw new Error('invalid_input');out.purposes=[...new Set(value.purposes||[])];
 if(!Array.isArray(value.related||[])||(value.related||[]).length>20||(value.related||[]).some(x=>!Number.isSafeInteger(x)||x<1))throw new Error('invalid_input');out.related=[...new Set(value.related||[])];
 for(const [id,d] of Object.entries(value.variantDetails||{})){if(!/^[1-9][0-9]*$/.test(id)||!d||typeof d!=='object'||Array.isArray(d))throw new Error('invalid_input');const v={};for(const [k,x] of Object.entries(d)){if(['groupName','sku','fragrance','formulation','packaging'].includes(k)){if(typeof x!=='string'||x.length>200)throw new Error('invalid_input');v[k]=x;}else if(['volumeMl','weightGrams','packQuantity'].includes(k)){if(typeof x!=='number'||!Number.isFinite(x)||x<=0)throw new Error('invalid_input');v[k]=x;}else if(k==='translations'){v.translations=validateShowroom({translations:x}).translations;}else throw new Error('invalid_input');}out.variantDetails[id]=v;}
 return out;
}
function recommend(products,{purpose='',budget=Infinity,fragrance=''}={}){
 return products.filter(p=>p.showroom?.published && (!purpose||p.showroom.content.purposes.includes(purpose))).flatMap(p=>p.variants.filter(v=>v.stock>0&&v.priceNowKes<=budget&&(!fragrance||p.showroom.content.variantDetails[v.id]?.fragrance===fragrance)).map(v=>({productId:p.id,variantId:v.id,price:v.priceNowKes}))).sort((a,b)=>a.price-b.price);
}
module.exports={validateShowroom,recommend};

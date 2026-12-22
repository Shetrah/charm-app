// Small HTTP router for this project's JSON API and static application; no external runtime dependencies.
const http=require('node:http'),fs=require('node:fs'),path=require('node:path');
const types={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.json':'application/json; charset=utf-8','.svg':'image/svg+xml','.ico':'image/x-icon','.png':'image/png','.jpg':'image/jpeg','.jpeg':'image/jpeg','.webp':'image/webp','.webmanifest':'application/manifest+json'};
function express(){
 const layers=[];
 const app={};
 for(const method of ['get','post','patch','put','delete']) app[method]=(route,...fns)=>layers.push({method:method.toUpperCase(),route,fns});
 app.use=(route,...fns)=>{if(typeof route==='function'){fns.unshift(route);route=null;}layers.push({route,fns});};
 app.handle=async(req,res)=>{
  let url;try{url=new URL(req.url,'http://localhost');}catch{return res.writeHead(400).end();}
  req.query=Object.fromEntries(url.searchParams);req.params={};req.ip=req.socket?.remoteAddress||req.headers['x-forwarded-for']||'unknown';
  res.status=n=>{res.statusCode=n;return res;};res.json=x=>{if(!res.writableEnded){res.setHeader('Content-Type','application/json; charset=utf-8');res.end(JSON.stringify(x));}return res;};
  res.cookie=(k,v,o)=>{const cookie=`${k}=${v}; Path=/; HttpOnly; SameSite=Lax${o.secure?'; Secure':''}; Max-Age=${Math.floor((o.maxAge||0)/1000)}`;const current=res.getHeader('Set-Cookie');res.setHeader('Set-Cookie',current===undefined?cookie:[...(Array.isArray(current)?current:[current]),cookie]);return res;};
  res.clearCookie=(k,o)=>res.cookie(k,'',{...o,maxAge:0});
  res.sendFile=file=>{try{const b=fs.readFileSync(file);res.setHeader('Content-Type',types[path.extname(file)]||'application/octet-stream');res.end(b);}catch{res.status(404).json({error:'not_found'});}};
  res.setHeader('X-Content-Type-Options','nosniff');res.setHeader('X-Frame-Options','DENY');res.setHeader('Referrer-Policy','same-origin');res.setHeader('Cache-Control','no-store');
  res.setHeader('Content-Security-Policy',"default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' https: data: blob:; connect-src 'self'; media-src 'self' https: blob:; frame-src https://www.youtube-nocookie.com; frame-ancestors 'none'; base-uri 'self'; form-action 'self'");
  try{
   if(!['GET','HEAD','OPTIONS'].includes(req.method)){
    if(req.headers['sec-fetch-site']==='cross-site')return res.status(403).json({error:'forbidden'});
    const origin=req.headers.origin; if(origin){const expected=process.env.SITE_URL?new URL(process.env.SITE_URL).origin:null;if(new URL(origin).host!==req.headers.host && origin!==expected)return res.status(403).json({error:'forbidden'});}
    const imageUpload=/^\/api\/admin\/products\/\d+\/(?:variants\/\d+\/)?image$/.test(url.pathname) || /^\/api\/admin\/showroom\/\d+\/media$/.test(url.pathname);
    const reviewUpload=req.method === 'POST' && /^\/api\/products\/\d+\/reviews$/.test(url.pathname);
    const limit=reviewUpload?17*1024*1024:imageUpload?4*1024*1024:102400;
    let size=0, chunks=[];for await(const chunk of req){size+=chunk.length;if(size>limit){res.status(413).json({error:'invalid_input'});return;}chunks.push(chunk);}
    const raw=Buffer.concat(chunks);
    if(imageUpload)req.body=raw;
    else if(raw.length){if(!String(req.headers['content-type']).startsWith('application/json'))return res.status(415).json({error:'invalid_input'});try{req.body=JSON.parse(raw.toString());}catch{return res.status(400).json({error:'invalid_input'});}}
   }
   const stack=[];
   for(const l of layers){let params={};if(l.method){if(l.method!==req.method)continue;const a=l.route.split('/'),b=url.pathname.split('/');if(a.length!==b.length||a.some((v,i)=>!v.startsWith(':')&&v!==b[i]))continue;for(let i=0;i<a.length;i++)if(a[i].startsWith(':'))params[a[i].slice(1)]=decodeURIComponent(b[i]);}else if(l.route && url.pathname!==l.route && !url.pathname.startsWith(l.route+'/'))continue;for(const fn of l.fns)stack.push({fn,params});}
   let index=0;const next=async()=>{if(res.writableEnded)return;const layer=stack[index++];if(!layer)return res.status(404).json({error:'not_found'});req.params=layer.params;return layer.fn(req,res,next);};await next();
  }catch(e){console.error(e);if(!res.writableEnded)res.status(500).json({error:'server_error'});}
 };
 app.listen=(...args)=>http.createServer(app.handle).listen(...args);
 return app;
}
express.json=()=> (_req,_res,next)=>next();
express.static=root=>(req,res,next)=>{if(req.method!=='GET')return next();const url=new URL(req.url,'http://localhost');let file;try{file=path.resolve(root,'.'+decodeURIComponent(url.pathname));}catch{return next();}if(!file.startsWith(root+path.sep)||!fs.existsSync(file)||!fs.statSync(file).isFile()||file.split(path.sep).some(x=>x.startsWith('.')))return next();return res.sendFile(file);};
module.exports=express;

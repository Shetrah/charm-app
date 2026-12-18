process.env.NODE_ENV='test';process.env.CHARM_DEMO_PAYMENTS='0';process.env.ADMIN_EMAIL='admin@charm.test';process.env.ADMIN_PASSWORD='password-123456';
const {test,before,after}=require('node:test');const assert=require('node:assert/strict');const fs=require('node:fs');const path=require('node:path');const {createApp}=require('../src/sqlite-test-server');
let server,db,base,seq=0;before(async()=>{const x=await createApp({dbFile:':memory:'});db=x.db;server=x.app.listen(0);await new Promise(r=>server.once('listening',r));base='http://127.0.0.1:'+server.address().port;});after(async()=>{await new Promise(r=>server.close(r));await db.close();});
function client(){let cookie='';const send=async(method,url,body)=>{const r=await fetch(base+url,{method,headers:{'content-type':'application/json',cookie},body:body?JSON.stringify(body):undefined});if(r.headers.has('set-cookie'))cookie=r.headers.get('set-cookie').split(';')[0];return {status:r.status,data:await r.json()};};send.binary=async(method,url,body,type)=>{const r=await fetch(base+url,{method,headers:{'content-type':type,cookie},body});if(r.headers.has('set-cookie'))cookie=r.headers.get('set-cookie').split(';')[0];return {status:r.status,data:await r.json()};};return send;}
async function customer(ref){const c=client(),n=++seq;const r=await c('POST','/api/auth/register',{name:'Person '+n,email:`p${n}@test.local`,password:'password123',ref});assert.equal(r.status,201);return {c,user:r.data.user};}
const bal=(id,pid)=>db.prepare('SELECT count FROM progress WHERE user_id=? AND product_id=?').get(id,pid)?.count||0;
test('unpaid orders cannot earn; verify exact amount and unique receipt; cancellation restores inventory; delivery transitions',async()=>{
 const admin=client();await admin('POST','/api/auth/login',{email:process.env.ADMIN_EMAIL,password:process.env.ADMIN_PASSWORD});const u=await customer(),f=await customer(u.user.referralCode);
 const p=(await u.c('GET','/api/products')).data.products[0],v=p.variants[0],body={lines:[{variantId:v.id,qty:3}],delivery:'Pickup',requestKey:'order-a'};
 const a=await u.c('POST','/api/orders',body);assert.equal(a.status,201);assert.equal(a.data.paymentStatus,'pending');assert.equal(bal(u.user.id,p.id),0);
 assert.equal((await u.c('POST','/api/rewards/claim',{productId:p.id,variantId:v.id,delivery:'Pickup',requestKey:'claim'})).status,409);
 assert.equal((await u.c('POST',`/api/admin/orders/${a.data.orderId}/confirm`,{reference:'REAL1',amount:3*v.priceKes})).status,403);
 assert.equal((await admin('POST',`/api/admin/orders/${a.data.orderId}/confirm`,{reference:'REAL1',amount:1})).status,409);
 const confirm={reference:'REAL1',amount:3*v.priceKes};assert.equal((await admin('POST',`/api/admin/orders/${a.data.orderId}/confirm`,confirm)).status,200);assert.equal((await admin('POST',`/api/admin/orders/${a.data.orderId}/confirm`,confirm)).status,200);assert.equal(bal(u.user.id,p.id),3);
 const b=await f.c('POST','/api/orders',{...body,requestKey:'order-b'});assert.equal((await admin('POST',`/api/admin/orders/${b.data.orderId}/confirm`,confirm)).data.error,'duplicate_payment');assert.equal(bal(f.user.id,p.id),0);
 const stock=db.prepare('SELECT stock FROM variants WHERE id=?').get(v.id).stock;assert.equal((await f.c('PATCH',`/api/orders/${b.data.orderId}`,{cancel:true})).status,200);assert.equal(db.prepare('SELECT stock FROM variants WHERE id=?').get(v.id).stock,stock+3);
 assert.equal((await admin('PATCH',`/api/admin/orders/${a.data.orderId}`,{status:'delivered'})).status,409);for(const status of ['packed','dispatched','delivered'])assert.equal((await admin('PATCH',`/api/admin/orders/${a.data.orderId}`,{status})).status,200);
 const claim=await u.c('POST','/api/rewards/claim',{productId:p.id,variantId:v.id,delivery:'Pickup',requestKey:'claim2'});assert.equal(claim.status,201);assert.equal(bal(u.user.id,p.id),0);
 assert.equal((await f.c('PATCH',`/api/orders/${a.data.orderId}`,{cancel:true})).status,409);
});
test('admin product images require admin access, validate file signatures and serve saved images',async()=>{
 const anonymous=client(),admin=client();
 const product=db.prepare('SELECT id FROM products ORDER BY id LIMIT 1').get();
 const image=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/qQcAAAAASUVORK5CYII=','base64');
 const savedFiles=[];
 assert.equal((await anonymous.binary('PUT',`/api/admin/products/${product.id}/image`,image,'image/png')).status,403);
 await admin('POST','/api/auth/login',{email:process.env.ADMIN_EMAIL,password:process.env.ADMIN_PASSWORD});
 const oversized=await admin.binary('PUT',`/api/admin/products/${product.id}/image`,Buffer.alloc(4*1024*1024+1),'image/png');
 assert.equal(oversized.status,413);
 const invalid=await admin.binary('PUT',`/api/admin/products/${product.id}/image`,Buffer.alloc(24),'image/png');
 assert.equal(invalid.status,409);assert.equal(invalid.data.error,'invalid_image');
 try {
  const uploaded=await admin.binary('PUT',`/api/admin/products/${product.id}/image`,image,'image/png');
  assert.equal(uploaded.status,200);assert.match(uploaded.data.imageUrl,/^\/uploads\/[a-f0-9]{32}\.png$/);
  const firstFile=path.join(__dirname,'..','public','uploads',uploaded.data.imageUrl.slice('/uploads/'.length));savedFiles.push(firstFile);
  const replacement=await admin.binary('PUT',`/api/admin/products/${product.id}/image`,image,'image/png');
  assert.equal(replacement.status,200);assert.notEqual(replacement.data.imageUrl,uploaded.data.imageUrl);
  const replacementFile=path.join(__dirname,'..','public','uploads',replacement.data.imageUrl.slice('/uploads/'.length));savedFiles.push(replacementFile);
  assert.equal(fs.existsSync(firstFile),false);
  assert.equal(db.prepare('SELECT image_url FROM products WHERE id=?').get(product.id).image_url,replacement.data.imageUrl);
  const asset=await fetch(base+replacement.data.imageUrl);
  assert.equal(asset.status,200);assert.equal(asset.headers.get('content-type'),'image/png');
  assert.deepEqual(Buffer.from(await asset.arrayBuffer()),image);
 } finally {for(const file of savedFiles)if(fs.existsSync(file))fs.unlinkSync(file);}
});
test('variant images upload per size and deletion preserves order labels but protects unpaid and final variants',async()=>{
 const admin=client(),anonymous=client();
 await admin('POST','/api/auth/login',{email:process.env.ADMIN_EMAIL,password:process.env.ADMIN_PASSWORD});
 const shopper=await customer(),product=(await shopper.c('GET','/api/products?lang=sw')).data.products[0];
 const variant=product.variants[0],image=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/qQcAAAAASUVORK5CYII=','base64');
 assert.equal((await anonymous.binary('PUT',`/api/admin/products/${product.id}/variants/${variant.id}/image`,image,'image/png')).status,403);
 const uploaded=await admin.binary('PUT',`/api/admin/products/${product.id}/variants/${variant.id}/image`,image,'image/png');
 assert.equal(uploaded.status,200);assert.match(uploaded.data.imageUrl,/^\/uploads\/[a-f0-9]{32}\.png$/);
 const imageFile=path.join(__dirname,'..','public','uploads',uploaded.data.imageUrl.slice('/uploads/'.length));
 try {
  const order=await shopper.c('POST','/api/orders',{lines:[{variantId:variant.id,qty:1}],delivery:'Pickup',requestKey:'variant-delete-pending'});
  assert.equal(order.status,201);
  const blocked=await admin('DELETE',`/api/admin/products/${product.id}/variants/${variant.id}`);
  assert.equal(blocked.status,409);assert.equal(blocked.data.error,'variant_pending_order');
  assert.equal((await shopper.c('PATCH',`/api/orders/${order.data.orderId}`,{cancel:true})).status,200);
  assert.equal((await admin('DELETE',`/api/admin/products/${product.id}/variants/${variant.id}`)).status,200);
  assert.equal(db.prepare('SELECT variant_id FROM order_items WHERE order_id=?').get(order.data.orderId).variant_id,null);
  const history=await shopper.c('GET','/api/orders?lang=sw');
  assert.equal(history.data.orders[0].items[0].variantLabel,variant.label);
  assert.equal(fs.existsSync(imageFile),false);
  const remaining=product.variants.find(item=>item.id!==variant.id);
  const last=await admin('DELETE',`/api/admin/products/${product.id}/variants/${remaining.id}`);
  assert.equal(last.status,409);assert.equal(last.data.error,'variant_last');
 } finally {if(fs.existsSync(imageFile))fs.unlinkSync(imageFile);}
});

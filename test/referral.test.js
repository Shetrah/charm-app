process.env.NODE_ENV = 'test'; process.env.CHARM_DEMO_PAYMENTS='1'; // disables rate limits so many accounts can be created
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { createApp } = require('../src/sqlite-test-server');

let server, base, db; let seq=0;
const ADMIN = { email: 'admin@test.local', password: 'admin-test-pass' };
process.env.ADMIN_EMAIL = ADMIN.email;
process.env.ADMIN_PASSWORD = ADMIN.password;

before(async () => {
  const made = await createApp({ dbFile: ':memory:' });
  db = made.db;
  server = made.app.listen(0);
  if(!server.listening) await new Promise(resolve=>server.once('listening',resolve));
  base = `http://127.0.0.1:${server.address().port}`;
});
after(async () => {
  await new Promise(resolve => server.close(resolve));
  await db.close();
});

// Minimal cookie-aware client.
function client() {
  let cookie = '';
  return async (method, path, body) => {
    if(method==='POST' && ['/api/orders','/api/rewards/claim'].includes(path)) body={delivery:'Test collection',requestKey:'test-'+(++seq),...body};
    const res = await fetch(base + path, {
      method, headers: { 'Content-Type': 'application/json', ...(cookie ? { cookie } : {}) },
      body: body ? JSON.stringify(body) : undefined,
    });
    const set = res.headers.get('set-cookie');
    if (set) cookie = set.split(';')[0];
    return { status: res.status, data: await res.json().catch(() => ({})) };
  };
}

let n = 0;
async function newCustomer(ref) {
  const c = client();
  n++;
  const r = await c('POST', '/api/auth/register', {
    name: `Customer ${n}`, email: `c${n}@test.local`, password: 'password123', phone: '07' + n, lang: 'en', ref,
  });
  assert.equal(r.status, 201, JSON.stringify(r.data));
  return { c, user: r.data.user };
}
const variantsOf = async (c, productSlug) => {
  const { data } = await c('GET', '/api/products');
  return data.products.find(p => p.slug === productSlug);
};
const productId = slug => db.prepare('SELECT id FROM products WHERE slug = ?').get(slug).id;
const progress = (uid, slug) => db.prepare('SELECT count FROM progress WHERE user_id = ? AND product_id = ?')
  .get(uid, productId(slug))?.count ?? 0;
const setSetting = (k, v) => db.prepare('INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value').run(k, v);
const resetSettings = () => db.prepare('DELETE FROM settings').run();

test('three referred first purchases earn one free bottle, then progress resets', async () => {
  resetSettings();
  const referrer = await newCustomer();
  const code = referrer.user.referralCode;
  const shower = await variantsOf(referrer.c, 'shower-gel');
  const small = shower.variants[0].id;
  await referrer.c('POST','/api/orders',{lines:[{variantId:small,qty:1}]});
  // Three referred customers each buy the same product once.
  for (let i = 0; i < 3; i++) {
    const friend = await newCustomer(code);
    const r = await friend.c('POST', '/api/orders', { lines: [{ variantId: small, qty: 1 }] });
    assert.equal(r.status, 201);
  }
  assert.equal(progress(referrer.user.id, 'shower-gel'), 4);

  // Referrer claims a different variant of the same product, which is allowed.
  const large = shower.variants[1].id;
  const claim = await referrer.c('POST', '/api/rewards/claim', { productId: shower.id, variantId: large });
  assert.equal(claim.status, 201, JSON.stringify(claim.data));
  assert.equal(progress(referrer.user.id, 'shower-gel'), 1);
  const free = db.prepare('SELECT * FROM order_items WHERE order_id = ?').get(claim.data.orderId);
  assert.equal(free.is_free, 1);
  assert.equal(free.variant_id, large);
  assert.equal(db.prepare('SELECT rewards_claimed FROM users WHERE id = ?').get(referrer.user.id).rewards_claimed, 1);
});

test('a referred person counts once per product, even on repeat purchases', async () => {
  resetSettings();
  const referrer = await newCustomer();
  const friend = await newCustomer(referrer.user.referralCode);
  const v = (await variantsOf(friend.c, 'shampoo')).variants[0].id;
  await friend.c('POST', '/api/orders', { lines: [{ variantId: v, qty: 1 }] });
  await friend.c('POST', '/api/orders', { lines: [{ variantId: v, qty: 2 }] });
  assert.equal(progress(referrer.user.id, 'shampoo'), 1);
});

test('own purchases count toward reward and self-referral via a second account is allowed', async () => {
  resetSettings();
  const buyer = await newCustomer();
  const alt = await newCustomer(buyer.user.referralCode); // second account of the same person
  const v = (await variantsOf(buyer.c, 'handwash')).variants[0].id;
  await buyer.c('POST', '/api/orders', { lines: [{ variantId: v, qty: 2 }] });
  await alt.c('POST', '/api/orders', { lines: [{ variantId: v, qty: 1 }] });
  assert.equal(progress(buyer.user.id, 'handwash'), 3); // 2 own + 1 referred
});

test('admin can stop own purchases counting; referrals still count', async () => {
  resetSettings();
  setSetting('own_counts', '0');
  const buyer = await newCustomer();
  const v = (await variantsOf(buyer.c, 'laundry')).variants[0].id;
  await buyer.c('POST', '/api/orders', { lines: [{ variantId: v, qty: 2 }] });
  assert.equal(progress(buyer.user.id, 'laundry'), 0);
  resetSettings();
});

test('claiming before enough purchases is refused', async () => {
  resetSettings();
  const u = await newCustomer();
  const p = await variantsOf(u.c, 'dishwash');
  const r = await u.c('POST', '/api/rewards/claim', { productId: p.id, variantId: p.variants[0].id });
  assert.equal(r.status, 409);
  assert.equal(r.data.error, 'not_enough_purchases');
});

test('free bottles never count toward progress', async () => {
  resetSettings();
  const referrer = await newCustomer();
  const p = await variantsOf(referrer.c, 'tire-wax');
  await referrer.c('POST','/api/orders',{lines:[{variantId:p.variants[0].id,qty:1}]});
  for (let i = 0; i < 3; i++) {
    const f = await newCustomer(referrer.user.referralCode);
    await f.c('POST', '/api/orders', { lines: [{ variantId: p.variants[0].id, qty: 1 }] });
  }
  await referrer.c('POST', '/api/rewards/claim', { productId: p.id, variantId: p.variants[0].id });
  assert.equal(progress(referrer.user.id, 'tire-wax'), 1);
});

test('paused program and reward caps are enforced', async () => {
  resetSettings();
  const u = await newCustomer();
  const p = await variantsOf(u.c, 'interior');
  setSetting('required', '1');
  await u.c('POST', '/api/orders', { lines: [{ variantId: p.variants[0].id, qty: 1 }] });
  setSetting('max_rewards', '1');
  assert.equal((await u.c('POST', '/api/rewards/claim', { productId: p.id, variantId: p.variants[0].id })).status, 201);
  await u.c('POST', '/api/orders', { lines: [{ variantId: p.variants[0].id, qty: 1 }] });
  const capped = await u.c('POST', '/api/rewards/claim', { productId: p.id, variantId: p.variants[0].id });
  assert.equal(capped.data.error, 'reward_limit');
  setSetting('max_rewards', '0');
  setSetting('enabled', '0');
  const paused = await u.c('POST', '/api/rewards/claim', { productId: p.id, variantId: p.variants[0].id });
  assert.equal(paused.data.error, 'rewards_paused');
  resetSettings();
});

test('stock is enforced at checkout and a failed order changes nothing', async () => {
  resetSettings();
  const u = await newCustomer();
  const p = await variantsOf(u.c, 'windshield');
  const v = p.variants[0];
  db.prepare('UPDATE variants SET stock = 2 WHERE id = ?').run(v.id);
  const before = 2;
  const r = await u.c('POST', '/api/orders', { lines: [{ variantId: v.id, qty: 3 }] });
  assert.equal(r.data.error, 'out_of_stock');
  assert.equal(db.prepare('SELECT stock FROM variants WHERE id = ?').get(v.id).stock, before);
  assert.equal(progress(u.user.id, 'windshield'), 0);
});

test('admin endpoints reject customers and accept the admin', async () => {
  const u = await newCustomer();
  assert.equal((await u.c('GET', '/api/admin/summary')).status, 403);
  const admin = client();
  const login = await admin('POST', '/api/auth/login', ADMIN);
  assert.equal(login.status, 200);
  assert.equal((await admin('GET', '/api/admin/summary')).status, 200);
});

test('admin order and customer product labels follow the requested language', async () => {
  const buyer = await newCustomer();
  const product = await variantsOf(buyer.c, 'shower-gel');
  await buyer.c('POST', '/api/orders', { lines: [{ variantId: product.variants[0].id, qty: 1 }] });
  const admin = client();
  assert.equal((await admin('POST', '/api/auth/login', ADMIN)).status, 200);

  const customers = await admin('GET', '/api/admin/customers?lang=sw');
  const customer = customers.data.customers.find(entry => entry.id === buyer.user.id);
  assert.equal(customer.progress[0].name, db.prepare('SELECT name_sw FROM products WHERE id = ?').get(product.id).name_sw);

  const orders = await admin('GET', '/api/admin/orders?lang=sw');
  assert.equal(orders.data.orders[0].items[0].productName,
    db.prepare('SELECT name_sw FROM products WHERE id = ?').get(product.id).name_sw);
});

test('invitations validate addresses and send for each recipient', async () => {
  const u = await newCustomer();
  const bad = await u.c('POST', '/api/referrals/invite', { emails: ['not-an-email'] });
  assert.equal(bad.data.error, 'no_valid_emails');
  const ok = await u.c('POST', '/api/referrals/invite', { emails: ['a@x.test', 'a@x.test', 'b@x.test'] });
  assert.equal(ok.data.sent, 0); assert.equal(ok.data.queued,2); assert.equal(ok.data.demo,true);
});

test('three personal units in one order earn a reward; excess progress carries forward',async()=>{
 resetSettings();const u=await newCustomer();const p=await variantsOf(u.c,'dishwash');const v=p.variants[0].id;
 assert.equal((await u.c('POST','/api/orders',{lines:[{variantId:v,qty:7}]})).status,201);
 const b=(await u.c('GET','/api/referrals')).data.progress.find(x=>x.productId===p.id);assert.equal(b.available,2);
 const requestKey='claim-retry';const a=await u.c('POST','/api/rewards/claim',{productId:p.id,variantId:v,requestKey});const retry=await u.c('POST','/api/rewards/claim',{productId:p.id,variantId:v,requestKey});assert.equal(a.status,201);assert.equal(a.data.orderId,retry.data.orderId);assert.equal(progress(u.user.id,'dishwash'),4);
});
test('referral-only progress requires own purchase; separate paths do not mix by default',async()=>{
 resetSettings();const u=await newCustomer();const p=await variantsOf(u.c,'laundry');const v=p.variants[0].id;
 for(let i=0;i<3;i++){const f=await newCustomer(u.user.referralCode);await f.c('POST','/api/orders',{lines:[{variantId:v,qty:1}]});}
 assert.equal((await u.c('POST','/api/rewards/claim',{productId:p.id,variantId:v})).data.error,'not_enough_purchases');
 await u.c('POST','/api/orders',{lines:[{variantId:v,qty:1}]});assert.equal((await u.c('POST','/api/rewards/claim',{productId:p.id,variantId:v})).status,201);
 const f=await newCustomer(u.user.referralCode);await f.c('POST','/api/orders',{lines:[{variantId:v,qty:1}]});await u.c('POST','/api/orders',{lines:[{variantId:v,qty:1}]});
 assert.equal((await u.c('POST','/api/rewards/claim',{productId:p.id,variantId:v})).status,409);setSetting('mixed','1');assert.equal((await u.c('POST','/api/rewards/claim',{productId:p.id,variantId:v})).status,201);resetSettings();
});
test('checkout referral attachment works and duplicate order requests are idempotent',async()=>{
 const u=await newCustomer(),f=await newCustomer();const p=await variantsOf(f.c,'shampoo');const body={lines:[{variantId:p.variants[0].id,qty:1}],ref:u.user.referralCode,requestKey:'same-order'};
 const a=await f.c('POST','/api/orders',body),b=await f.c('POST','/api/orders',body);assert.equal(a.status,201);assert.equal(a.data.orderId,b.data.orderId);assert.equal(progress(u.user.id,'shampoo'),1);
});
test('per-product rule, scheduled promotion and catalogue creation work',async()=>{
 resetSettings();const admin=client();await admin('POST','/api/auth/login',ADMIN);
 const p=await admin('POST','/api/admin/products',{name:'Test cleaner',category:'other',label:'500 ml',priceKes:100,stock:20});assert.equal(p.status,201);const id=p.data.id;
 assert.equal((await admin('PUT',`/api/admin/product-rules/${id}`,{required:2,rewardUnits:2})).status,200);
 assert.equal((await admin('POST','/api/admin/promotions',{productId:id,pct:20,startsAt:'2099-01-01T00:00:00Z'})).status,201);
 const u=await newCustomer();const prod=(await u.c('GET','/api/products')).data.products.find(p=>p.id===id);assert.equal(prod.variants[0].priceNowKes,100);
 await u.c('POST','/api/orders',{lines:[{variantId:prod.variants[0].id,qty:2}]});const r=await u.c('POST','/api/rewards/claim',{productId:id,variantId:prod.variants[0].id});assert.equal(r.status,201);assert.equal(db.prepare('SELECT qty FROM order_items WHERE order_id=?').get(r.data.orderId).qty,2);
});

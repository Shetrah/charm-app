// SQLite-backed integration harness used only by the automated tests.
const express = require('./http');
const path = require('path');
const crypto = require('node:crypto');
const db0 = require('./db');
const auth = require('./auth');
const { claimReward, rewardState, RuleError } = require('./referral');
const shop = require('./shop');
const { sendReferralInvite } = require('./mailer');
const { saveProductImage, removeProductImage } = require('./storage');

async function createApp({ dbFile } = {}) {
  const demo = process.env.CHARM_DEMO_PAYMENTS === '1' && process.env.NODE_ENV !== 'production';
  const db = await db0.open(process.env.NODE_ENV === 'test' ? dbFile : undefined);
  try {
    if(!demo && await db.prepare("SELECT 1 FROM orders WHERE payment_ref LIKE 'DEMO-%' AND payment_status='paid'").get()) throw new Error('Demo orders found. Use a separate clean DB_FILE for real payments.');
    await db0.seed(db);
  } catch (error) {
    await db.close();
    throw error;
  }
  const app = express();
  const uploadsDir = path.join(__dirname, '..', 'public', 'uploads');
  const siteUrl = process.env.SITE_URL || 'http://localhost:3000';
  app.use(express.json({ limit: '100kb' }));
  app.use(express.static(path.join(__dirname, '..', 'public')));

  // ---- helpers ----
  const cookieOpts = { httpOnly: true, sameSite: 'lax', secure: process.env.NODE_ENV === 'production', path: '/' };
  const tokenOf = req => (req.headers.cookie || '').split(';').map(c => c.trim())
    .find(c => c.startsWith('sid='))?.slice(4);
  const langOf = req => shop.LANGS.includes(req.query.lang) ? req.query.lang : 'en';
  const currentUser = req => auth.userFromToken(db, tokenOf(req));
  const requireUser = async (req, res, next) => {
    req.user = await currentUser(req);
    return req.user ? next() : res.status(401).json({ error: 'not_signed_in' });
  };
  const requireAdmin = async (req, res, next) => {
    req.user = await currentUser(req);
    return req.user?.role === 'admin' ? next() : res.status(403).json({ error: 'forbidden' });
  };
  const handle = fn => async (req, res) => {
    try { await fn(req, res); }
    catch (e) {
      if (e instanceof RuleError || e.code==='invalid_input') return res.status(409).json({ error: e.code });
      console.error(e);
      res.status(500).json({ error: 'server_error' });
    }
  };
  // Small fixed-window limiter per key, used for login and invitations.
  const hits = new Map();
  let lastSweep=0;
  const limit = (key, max, windowMs) => {
    const now = Date.now(); if(now-lastSweep>3600e3){for(const [k,v] of hits) if(v.every(t=>now-t>86400e3))hits.delete(k);lastSweep=now;} const h = (hits.get(key) || []).filter(t => now - t < windowMs);
    if (h.length >= max) return false;
    h.push(now); hits.set(key, h); return true;
  };
  const audit=(id,action,details)=>db.prepare('INSERT INTO admin_audit(admin_id,action,details) VALUES(?,?,?)').run(id,action,JSON.stringify(details));
  const publicUser = u => ({
    id: u.id, name: u.name, email: u.email, phone: u.phone, role: u.role, lang: u.lang, referralCode: u.referral_code, referredBy: u.referred_by,
  });

  // ---- auth ----
  app.post('/api/auth/register', handle(async (req, res) => {
    const { name, email, password, phone, lang, ref } = req.body || {};
    if (typeof name!=='string'||!name.trim()||name.length>100||typeof email!=='string'||email.length>254||!/^\S+@\S+\.\S+$/.test(email.trim())||typeof password!=='string'||password.length<8||password.length>128|| (phone && (typeof phone!=='string'||phone.length>40))) return res.status(400).json({ error: 'invalid_input' });
    if (!limit('reg:' + req.ip, 10, 3600e3) && process.env.NODE_ENV !== 'test') return res.status(429).json({ error: 'too_many_requests' });
    if (await db.prepare('SELECT 1 FROM users WHERE email = ?').get(email.toLowerCase().trim())) return res.status(409).json({ error: 'email_taken' });
    const referrer = ref ? await db.prepare('SELECT id FROM users WHERE referral_code = ? AND role = \'customer\'').get(String(ref).trim().toUpperCase()) : null;
    if(ref && !referrer) throw new RuleError('invalid_referral');
    const code = await db0.newReferralCode(db, name);
    let id;
    try {
      id = (await db.prepare(`INSERT INTO users (name, email, phone, password_hash, lang, referral_code, referred_by)
                           VALUES (?, ?, ?, ?, ?, ?, ?) RETURNING id`)
        .get(name.trim(), email.toLowerCase().trim(), phone || null, auth.hashPassword(password),
             shop.LANGS.includes(lang) ? lang : 'en', code, referrer ? referrer.id : null)).id;
    } catch (error) {
      if (error.code === '23505' && error.constraint === 'users_email_key') return res.status(409).json({ error: 'email_taken' });
      throw error;
    }
    res.cookie('sid', await auth.createSession(db, id), { ...cookieOpts, maxAge: auth.SESSION_DAYS * 864e5 });
    res.status(201).json({ user: publicUser(await db.prepare('SELECT * FROM users WHERE id = ?').get(id)), referredByApplied: !!referrer });
  }));

  app.post('/api/auth/login', handle(async (req, res) => {
    const { email = '', password = '' } = req.body || {};
    if(typeof email!=='string'||typeof password!=='string'||email.length>254||password.length>128) throw new RuleError('invalid_input');
    if ((!limit('login-ip:' + req.ip, 40, 900e3)||!limit('login:' + req.ip + email.toLowerCase().trim(), 10, 900e3)) && process.env.NODE_ENV !== 'test') return res.status(429).json({ error: 'too_many_requests' });
    const u = await db.prepare('SELECT * FROM users WHERE email = ?').get(String(email).toLowerCase().trim());
    if (!u || !auth.verifyPassword(password, u.password_hash)) return res.status(401).json({ error: 'bad_credentials' });
    res.cookie('sid', await auth.createSession(db, u.id), { ...cookieOpts, maxAge: auth.SESSION_DAYS * 864e5 });
    res.json({ user: publicUser(u) });
  }));

  app.post('/api/auth/logout', handle(async (req, res) => {
    await auth.destroySession(db, tokenOf(req));
    res.clearCookie('sid', cookieOpts);
    res.json({ ok: true });
  }));

  app.get('/api/me', handle(async (req, res) => {
    const u = await currentUser(req);
    res.json({ user: u ? publicUser(u) : null });
  }));

  app.patch('/api/me', requireUser, handle(async (req, res) => {
    const { name, phone, lang } = req.body || {};
    if((name!==undefined&&(typeof name!=='string'||!name.trim()||name.length>100))||(phone!==undefined&&(typeof phone!=='string'||phone.length>40)))throw new RuleError('invalid_input');
    await db.prepare('UPDATE users SET name = COALESCE(?, name), phone = COALESCE(?, phone), lang = COALESCE(?, lang) WHERE id = ?')
      .run(name?.trim() || null, phone ?? null, shop.LANGS.includes(lang) ? lang : null, req.user.id);
    res.json({ user: publicUser(await db.prepare('SELECT * FROM users WHERE id = ?').get(req.user.id)) });
  }));

  // ---- shop ----
  app.get('/api/products', handle(async (req, res) => {
    res.json({ products: await shop.listProducts(db, langOf(req)), settings: await db0.getSettings(db), demo });
  }));

  app.post('/api/orders', requireUser, handle(async (req, res) => {
    if(req.user.role!=='customer') throw new RuleError('forbidden');
    const b=req.body||{}, lines=Array.isArray(b.lines)?b.lines.map(l=>({variantId:Number(l?.variantId),qty:Number(l?.qty)})):[];
    if(typeof b.delivery!=='string'||!b.delivery.trim()||b.delivery.length>500||typeof b.requestKey!=='string'||!b.requestKey||b.requestKey.length>100) throw new RuleError('invalid_input');
    if(b.paymentRef && (typeof b.paymentRef!=='string'||b.paymentRef.length>100)) throw new RuleError('invalid_input');
    const orderId=await shop.placeOrder(db,req.user,lines,{demo,delivery:b.delivery.trim(),requestKey:b.requestKey,ref:b.ref,paymentRef:b.paymentRef?.trim().toUpperCase()});
    res.status(201).json({orderId,paymentStatus:(await db.prepare('SELECT payment_status FROM orders WHERE id=?').get(orderId)).payment_status});
  }));

  app.get('/api/orders', requireUser, handle(async (req, res) => {
    res.json({ orders: await shop.ordersFor(db, req.user.id, langOf(req)) });
  }));

  // ---- referrals and rewards ----
  app.get('/api/referrals', requireUser, handle(async (req, res) => {
    const s = await db0.getSettings(db);
    const u = req.user;
    const products = await db.prepare('SELECT * FROM products WHERE active=1 ORDER BY id').all();
    const progress = await Promise.all(products.map(async p => ({productId:p.id,productName:shop.pick(langOf(req),'name',p),...await rewardState(db,u.id,p.id)})));
    const referrals=await db.prepare(`SELECT u.name,u.created_at,(SELECT COUNT(*) FROM orders o WHERE o.user_id=u.id AND o.payment_status='paid') AS purchases,(SELECT COUNT(*) FROM referral_credits c WHERE c.referred_id=u.id AND c.referrer_id=?) AS credited FROM users u WHERE u.referred_by=? ORDER BY u.id DESC`).all(u.id,u.id);
    const referredCount = (await db.prepare('SELECT COUNT(*) AS n FROM users WHERE referred_by = ?').get(u.id)).n;
    res.json({
      code: u.referral_code,
      link: `${siteUrl}/?ref=${u.referral_code}`,
      referredCount,
      rewardsClaimed: u.rewards_claimed,
      required: s.required,
      rewardUnits: s.rewardUnits,
      progress, referrals, maxRewards:s.maxRewards, enabled:s.enabled, mixed:s.mixed,
    });
  }));

  app.post('/api/referrals/invite', requireUser, handle(async (req, res) => {
    const emails = [...new Set((Array.isArray(req.body?.emails)?req.body.emails:[]).map(e => String(e).trim().toLowerCase()).filter(e => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e)))].slice(0, 10);
    if (!emails.length) return res.status(400).json({ error: 'no_valid_emails' });
    if (!limit('invite:' + req.user.id, 30, 86400e3) && process.env.NODE_ENV !== 'test') return res.status(429).json({ error: 'too_many_invites' });
    const ins = db.prepare('INSERT INTO invites (referrer_id, email) VALUES (?, ?)');
    let sent=0;
    for (const email of emails) {
      await ins.run(req.user.id, email);
      const result=await sendReferralInvite({ to: email, lang: req.user.lang, senderName: req.user.name, code: req.user.referral_code, siteUrl });
      if(result.sent) sent++;
    }
    res.json({ sent, queued: emails.length, demo: !process.env.SMTP_HOST });
  }));

  app.post('/api/rewards/claim', requireUser, handle(async (req, res) => {
    const b=req.body||{}, productId=+b.productId,variantId=+b.variantId;
    if(req.user.role!=='customer'||typeof b.delivery!=='string'||!b.delivery.trim()||b.delivery.length>500||typeof b.requestKey!=='string'||!b.requestKey||b.requestKey.length>100) throw new RuleError('invalid_input');
    const orderId=await db.transaction(async()=>{
      await db.prepare('SELECT id FROM users WHERE id=? FOR UPDATE').get(req.user.id);
      const existing=await db.prepare('SELECT id FROM orders WHERE user_id=? AND request_key=?').get(req.user.id,b.requestKey);if(existing)return existing.id;
      return await claimReward(db,req.user.id,productId,variantId,items=>shop.insertOrder(db,req.user.id,items,0,{delivery:b.delivery.trim(),requestKey:b.requestKey}),b.source);
    })();
    res.status(201).json({orderId});
  }));

  // ---- admin ----
  app.get('/api/admin/summary', requireAdmin, handle(async (req, res) => {
    const s = await db.prepare(`SELECT COUNT(*) AS orders, COALESCE(SUM(CASE WHEN payment_status='paid' THEN total_kes ELSE 0 END), 0) AS revenue, SUM(CASE WHEN payment_status='pending' THEN 1 ELSE 0 END) AS pending FROM orders`).get();
    const free = (await db.prepare(`SELECT COALESCE(SUM(qty), 0) AS n FROM order_items WHERE is_free = 1`).get()).n;
    const customers = (await db.prepare(`SELECT COUNT(*) AS n FROM users WHERE role = 'customer'`).get()).n;
    res.json({ orders: s.orders, pending:s.pending||0, revenueKes: s.revenue, freeBottles: free, customers, settings: await db0.getSettings(db) });
  }));

  app.get('/api/admin/settings', requireAdmin, handle(async (req, res) => res.json({ settings: await db0.getSettings(db) })));
  app.put('/api/admin/settings', requireAdmin, handle(async (req, res) => {
    await db.transaction(async()=>{await db0.setSettings(db,req.body||{});await audit(req.user.id,'settings',req.body||{});})();
    res.json({ settings: await db0.getSettings(db) });
  }));

  app.get('/api/admin/products', requireAdmin, handle(async (req, res) => {
    res.json({ products: await shop.listProducts(db, langOf(req), { includeInactive: true }) });
  }));
  app.put('/api/admin/products/:id', requireAdmin, handle(async (req, res) => {
    const id = +req.params.id;
    const { active, variants = [], imageUrl, name, description, category } = req.body || {};
    if(!Array.isArray(variants)) throw new RuleError('invalid_input');
    const tx = db.transaction(async () => {
      if (active !== undefined) await db.prepare('UPDATE products SET active = ? WHERE id = ?').run(active ? 1 : 0, id);
      if(imageUrl!==undefined) {if(typeof imageUrl!=='string'||imageUrl.length>1000|| (imageUrl&&!/^https:\/\//i.test(imageUrl)))throw new RuleError('invalid_input');await db.prepare('UPDATE products SET image_url=? WHERE id=?').run(imageUrl,id);}
      if(name!==undefined||description!==undefined||category!==undefined) {
        if(typeof name!=='string'||!name.trim()||name.length>100||typeof description!=='string'||description.length>2000||!['personal','household','automotive','other'].includes(category))throw new RuleError('invalid_input');
        await db.prepare('UPDATE products SET name_en=?,desc_en=?,category=? WHERE id=?').run(name.trim(),description,category,id);
      }
      for (const v of variants) {
        if(!Number.isInteger(v.priceKes)||v.priceKes<1||!Number.isInteger(v.stock)||v.stock<0)throw new RuleError('invalid_input');
        await db.prepare('UPDATE variants SET price_kes = ?, stock = ? WHERE id = ? AND product_id = ?')
          .run(Math.max(0, +v.priceKes), Math.max(0, +v.stock), +v.id, id);
      }
      await audit(req.user.id,'product_update',{id, ...req.body});
    });
    await tx();
    res.json({ ok: true });
  }));
  app.put('/api/admin/products/:id/image', requireAdmin, handle(async (req, res) => {
    const id=Number(req.params.id), type=String(req.headers['content-type']||'').split(';')[0].toLowerCase();
    const extensions={'image/png':'.png','image/jpeg':'.jpg','image/webp':'.webp'};
    const image=req.body;
    if(!Number.isInteger(id)||!extensions[type]||!Buffer.isBuffer(image)||image.length<16||image.length>4*1024*1024||!await db.prepare('SELECT 1 FROM products WHERE id=?').get(id))throw new RuleError('invalid_image');
    const isPng=type==='image/png'&&image.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10]))&&image.toString('ascii',12,16)==='IHDR';
    const isJpeg=type==='image/jpeg'&&image[0]===0xff&&image[1]===0xd8&&image[2]===0xff;
    const isWebp=type==='image/webp'&&image.toString('ascii',0,4)==='RIFF'&&image.toString('ascii',8,12)==='WEBP';
    if(!isPng&&!isJpeg&&!isWebp)throw new RuleError('invalid_image');
    const previousUrl=(await db.prepare('SELECT image_url FROM products WHERE id=?').get(id)).image_url;
    const imageUrl=await saveProductImage({image,contentType:type,extension:extensions[type],uploadsDir});
    try {
      await db.transaction(async()=>{
        await db.prepare('UPDATE products SET image_url=? WHERE id=?').run(imageUrl,id);
        await audit(req.user.id,'product_image_update',{id,imageUrl});
      })();
    } catch(error) {
      try { await removeProductImage(imageUrl,uploadsDir); }
      catch(cleanupError) { console.error('Unable to remove unreferenced product image',cleanupError); }
      throw error;
    }
    if(previousUrl!==imageUrl){
      try { await removeProductImage(previousUrl,uploadsDir); }
      catch(error) { console.error('Unable to remove replaced product image',error); }
    }
    res.json({imageUrl});
  }));

  app.get('/api/admin/promotions', requireAdmin, handle(async (req, res) => {
    res.json({ promotions: await db.prepare('SELECT * FROM promotions ORDER BY id DESC').all() });
  }));
  app.post('/api/admin/promotions', requireAdmin, handle(async (req, res) => {
    const {productId,pct,startsAt,endsAt}=req.body||{};
    if(!Number.isInteger(pct)||pct<1||pct>90||!await db.prepare('SELECT 1 FROM products WHERE id=?').get(+productId)|| (startsAt&&!Number.isFinite(Date.parse(startsAt)))||(endsAt&&!Number.isFinite(Date.parse(endsAt)))||(startsAt&&endsAt&&Date.parse(startsAt)>=Date.parse(endsAt)))throw new RuleError('invalid_input');
    await db.prepare('INSERT INTO promotions (product_id,pct,active,starts_at,ends_at) VALUES (?,?,1,?,?)').run(+productId,pct,startsAt?new Date(startsAt).toISOString():null,endsAt?new Date(endsAt).toISOString():null);
    await audit(req.user.id,'promotion_create',req.body);
    res.status(201).json({ ok: true });
  }));
  app.patch('/api/admin/promotions/:id', requireAdmin, handle(async (req, res) => {
    await db.transaction(async()=>{await db.prepare('UPDATE promotions SET active = ? WHERE id = ?').run(req.body?.active ? 1 : 0, +req.params.id);await audit(req.user.id,'promotion_status',{id:+req.params.id,active:!!req.body?.active});})();
    res.json({ ok: true });
  }));
  app.delete('/api/admin/promotions/:id', requireAdmin, handle(async (req, res) => {
    await db.transaction(async()=>{await db.prepare('DELETE FROM promotions WHERE id = ?').run(+req.params.id);await audit(req.user.id,'promotion_delete',{id:+req.params.id});})();
    res.json({ ok: true });
  }));

  app.get('/api/admin/orders', requireAdmin, handle(async (req, res) => {
    const orders = await db.prepare(`SELECT o.*, u.name AS customer FROM orders o JOIN users u ON u.id = o.user_id
                               ORDER BY o.id DESC LIMIT 200`).all();
    const result = await Promise.all(orders.map(async o => ({ id: o.id, customer: o.customer, totalKes: o.total_kes, createdAt: o.created_at, ...shop.orderInfo(o),
                                          items: await shop.itemsOf(db, o.id, langOf(req)) })));
    res.json({ orders: result });
  }));

  app.get('/api/admin/customers', requireAdmin, handle(async (req, res) => {
    const s = await db0.getSettings(db);
    const productNameColumn = { en: 'name_en', sw: 'name_sw', zh: 'name_zh' }[langOf(req)];
    const users = await db.prepare(`SELECT u.*, r.name AS referrer FROM users u LEFT JOIN users r ON r.id = u.referred_by
                              WHERE u.role = 'customer' ORDER BY u.id DESC LIMIT 500`).all();
    const customers = await Promise.all(users.map(async u => ({
      id: u.id, name: u.name, email: u.email, code: u.referral_code, referrer: u.referrer,
      referredCount: (await db.prepare('SELECT COUNT(*) AS n FROM users WHERE referred_by = ?').get(u.id)).n,
      rewardsClaimed: u.rewards_claimed, required: s.required,
      progress: await db.prepare(`SELECT p.${productNameColumn} AS name, pr.count FROM progress pr JOIN products p ON p.id = pr.product_id
                            WHERE pr.user_id = ? AND pr.count > 0`).all(u.id),
    })));
    res.json({ customers });
  }));

  app.post('/api/admin/orders/:id/confirm',requireAdmin,handle(async(req,res)=>{
    const id=+req.params.id, ref=req.body?.reference;
    if(typeof ref!=='string'||!ref.trim())throw new RuleError('invalid_input');
    const order=await db.prepare('SELECT total_kes FROM orders WHERE id=?').get(id);
    if(ref.trim().toUpperCase().startsWith('DEMO-')||!order||req.body.amount!==order.total_kes)throw new RuleError('invalid_input');
    await db.transaction(async()=>{await shop.confirmPayment(db,id,ref.trim().toUpperCase(),req.user.id);await audit(req.user.id,'payment_confirmed',{id,reference:ref,amount:req.body.amount});})();res.json({ok:true});
  }));
  app.patch('/api/admin/orders/:id',requireAdmin,handle(async(req,res)=>{
    await db.transaction(async()=>{await shop.updateOrder(db,+req.params.id,req.body?.status);await audit(req.user.id,'order_status',{id:+req.params.id,status:req.body?.status});})();res.json({ok:true});
  }));
  app.patch('/api/orders/:id',requireUser,handle(async(req,res)=>{
    const o=await db.prepare('SELECT * FROM orders WHERE id=? AND user_id=?').get(+req.params.id,req.user.id);
    if(!o||o.payment_status!=='pending')throw new RuleError('invalid_transition');
    if(req.body?.cancel===true)await shop.updateOrder(db,o.id,'cancelled');
    else {const ref=req.body?.reference;if(typeof ref!=='string'||!ref.trim()||ref.length>100)throw new RuleError('invalid_input');await db.prepare('UPDATE orders SET payment_ref=? WHERE id=?').run(ref.trim().toUpperCase(),o.id);}
    res.json({ok:true});
  }));
  app.get('/api/admin/product-rules',requireAdmin,handle(async(req,res)=>res.json({rules:await db.prepare('SELECT * FROM product_rules').all()})));
  app.put('/api/admin/product-rules/:id',requireAdmin,handle(async(req,res)=>{
    const id=+req.params.id,b=req.body||{};
    if(!await db.prepare('SELECT 1 FROM products WHERE id=?').get(id))throw new RuleError('invalid_input');
    for(const [k,max] of [['required',100],['rewardUnits',50]])if(b[k]!=null&&(!Number.isInteger(b[k])||b[k]<1||b[k]>max))throw new RuleError('invalid_input');
    for(const k of ['enabled','ownCounts'])if(b[k]!=null&&typeof b[k]!=='boolean')throw new RuleError('invalid_input');
    await db.transaction(async()=>{await db.prepare(`INSERT INTO product_rules(product_id,required,reward_units,enabled,own_counts) VALUES(?,?,?,?,?) ON CONFLICT(product_id) DO UPDATE SET required=excluded.required,reward_units=excluded.reward_units,enabled=excluded.enabled,own_counts=excluded.own_counts`).run(id,b.required??null,b.rewardUnits??null,b.enabled==null?null:+b.enabled,b.ownCounts==null?null:+b.ownCounts);await audit(req.user.id,'product_rules',{id,...b});})();res.json({ok:true});
  }));
  app.post('/api/admin/products',requireAdmin,handle(async(req,res)=>{
    const b=req.body||{}, name=String(b.name||'').trim(), label=String(b.label||'').trim(), desc=String(b.description||''), imageUrl=String(b.imageUrl||'').trim();
    if(!name||name.length>100||desc.length>2000||!label||label.length>100||!Number.isInteger(b.priceKes)||b.priceKes<1||!Number.isInteger(b.stock)||b.stock<0||!['personal','household','automotive','other'].includes(b.category)||imageUrl.length>1000||(imageUrl&&!/^https:\/\//i.test(imageUrl)))throw new RuleError('invalid_input');
    const id=await db.transaction(async()=>{const slug=name.toLowerCase().replace(/[^a-z0-9]+/g,'-')+'-'+crypto.randomBytes(3).toString('hex');const id=(await db.prepare('INSERT INTO products(slug,category,name_en,name_sw,name_zh,desc_en,desc_sw,desc_zh,image_url) VALUES(?,?,?,?,?,?,?,?,?) RETURNING id').get(slug,b.category,name,b.nameSw||name,b.nameZh||name,desc,b.descSw||desc,b.descZh||desc,imageUrl)).id;await db.prepare('INSERT INTO variants(product_id,label_en,label_sw,label_zh,price_kes,stock) VALUES(?,?,?,?,?,?)').run(id,label,b.labelSw||label,b.labelZh||label,b.priceKes,b.stock);await audit(req.user.id,'product_create',{id});return id;})();res.status(201).json({id});
  }));
  app.post('/api/admin/products/:id/variants',requireAdmin,handle(async(req,res)=>{
    const b=req.body||{},id=+req.params.id,label=String(b.label||'').trim();
    if(!label||label.length>100||!Number.isInteger(b.priceKes)||b.priceKes<1||!Number.isInteger(b.stock)||b.stock<0||!await db.prepare('SELECT 1 FROM products WHERE id=?').get(id))throw new RuleError('invalid_input');
    await db.prepare('INSERT INTO variants(product_id,label_en,label_sw,label_zh,price_kes,stock) VALUES(?,?,?,?,?,?)').run(id,label,b.labelSw||label,b.labelZh||label,b.priceKes,b.stock);await audit(req.user.id,'variant_create',{id,label});res.status(201).json({ok:true});
  }));
  app.put('/api/admin/products/:id/variants/:variantId/image',requireAdmin,handle(async(req,res)=>{
    const productId=Number(req.params.id),variantId=Number(req.params.variantId),type=String(req.headers['content-type']||'').split(';')[0].toLowerCase();
    const extensions={'image/png':'.png','image/jpeg':'.jpg','image/webp':'.webp'},image=req.body;
    if(!Number.isInteger(productId)||!Number.isInteger(variantId)||!extensions[type]||!Buffer.isBuffer(image)||image.length<16||image.length>4*1024*1024)throw new RuleError('invalid_image');
    const isPng=type==='image/png'&&image.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10]))&&image.toString('ascii',12,16)==='IHDR';
    const isJpeg=type==='image/jpeg'&&image[0]===0xff&&image[1]===0xd8&&image[2]===0xff;
    const isWebp=type==='image/webp'&&image.toString('ascii',0,4)==='RIFF'&&image.toString('ascii',8,12)==='WEBP';
    if(!isPng&&!isJpeg&&!isWebp)throw new RuleError('invalid_image');
    const variant=await db.prepare('SELECT image_url FROM variants WHERE id=? AND product_id=?').get(variantId,productId);
    if(!variant)throw new RuleError('not_found');
    const imageUrl=await saveProductImage({image,contentType:type,extension:extensions[type],uploadsDir});
    try {
      await db.transaction(async()=>{await db.prepare('UPDATE variants SET image_url=? WHERE id=? AND product_id=?').run(imageUrl,variantId,productId);await audit(req.user.id,'variant_image_update',{productId,variantId});})();
    } catch(error) {
      try { await removeProductImage(imageUrl,uploadsDir); }
      catch(cleanupError) { console.error('Unable to remove unreferenced variant image',cleanupError); }
      throw error;
    }
    if(variant.image_url&&variant.image_url!==imageUrl){
      try { await removeProductImage(variant.image_url,uploadsDir); }
      catch(error) { console.error('Unable to remove replaced variant image',error); }
    }
    res.json({imageUrl});
  }));
  app.delete('/api/admin/products/:id/variants/:variantId',requireAdmin,handle(async(req,res)=>{
    const productId=Number(req.params.id),variantId=Number(req.params.variantId);
    if(!Number.isInteger(productId)||!Number.isInteger(variantId))throw new RuleError('invalid_input');
    const variant=await db.prepare('SELECT image_url FROM variants WHERE id=? AND product_id=?').get(variantId,productId);
    if(!variant)throw new RuleError('not_found');
    const count=(await db.prepare('SELECT COUNT(*) AS n FROM variants WHERE product_id=?').get(productId)).n;
    if(count<=1)throw new RuleError('variant_last');
    if(await db.prepare(`SELECT 1 FROM order_items i JOIN orders o ON o.id=i.order_id
      WHERE i.variant_id=? AND o.payment_status='pending' AND o.status='awaiting_payment' LIMIT 1`).get(variantId))throw new RuleError('variant_pending_order');
    await db.transaction(async()=>{
      await db.prepare('UPDATE order_items SET variant_id=NULL WHERE variant_id=?').run(variantId);
      await db.prepare('DELETE FROM variants WHERE id=? AND product_id=?').run(variantId,productId);
      await audit(req.user.id,'variant_delete',{productId,variantId});
    })();
    try { await removeProductImage(variant.image_url,uploadsDir); }
    catch(error) { console.error('Unable to remove deleted variant image',error); }
    res.json({ok:true});
  }));
  app.get('/api/admin/audit',requireAdmin,handle(async(req,res)=>res.json({events:await db.prepare('SELECT * FROM admin_audit ORDER BY id DESC LIMIT 200').all(),rewards:await db.prepare('SELECT * FROM reward_audit ORDER BY id DESC LIMIT 200').all()})));

  app.use('/api', (req, res) => res.status(404).json({ error: 'not_found' }));
  // Single-page app fallback: any other GET serves the shell.
  app.use((req, res, next) => (req.method === 'GET'
    ? res.sendFile(path.join(__dirname, '..', 'public', 'index.html'))
    : next()));
  return { app, db };
}

module.exports = { createApp };

if (require.main === module) {
  const port = process.env.PORT || 3000;
  createApp().then(({ app }) => {
    app.listen(port, () => console.log(`Charm running on http://localhost:${port}`));
  }).catch(error => {
    console.error('Charm startup failed', error);
    process.exitCode = 1;
  });
}

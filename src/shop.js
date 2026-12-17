const { creditPaidItems, RuleError } = require('./referral');

const LANGS = ['en', 'sw', 'zh'];
const pick = (lang, base, row) => row[`${base}_${LANGS.includes(lang) ? lang : 'en'}`];

function bestPromo(db, productId) {
  const r = db.prepare(`SELECT MAX(pct) AS pct FROM promotions WHERE product_id = ? AND active = 1 AND (starts_at IS NULL OR datetime(starts_at)<=datetime('now')) AND (ends_at IS NULL OR datetime(ends_at)>datetime('now'))`).get(productId);
  return r.pct || 0;
}

function effectivePrice(price, pct) {
  return pct ? Math.round(price * (1 - pct / 100)) : price;
}

function listProducts(db, lang, { includeInactive = false } = {}) {
  const products = db.prepare(`SELECT * FROM products ${includeInactive ? '' : 'WHERE active = 1'} ORDER BY id`).all();
  const variants = db.prepare('SELECT * FROM variants ORDER BY id').all();
  return products.map(p => {
    const pct = bestPromo(db, p.id);
    return {
      id: p.id,
      slug: p.slug,
      category: p.category,
      active: !!p.active, imageUrl: p.image_url,
      name: pick(lang, 'name', p),
      description: pick(lang, 'desc', p),
      promoPct: pct,
      variants: variants.filter(v => v.product_id === p.id).map(v => ({
        id: v.id,
        label: pick(lang, 'label', v),
        priceKes: v.price_kes,
        priceNowKes: effectivePrice(v.price_kes, pct),
        stock: v.stock,
      })),
    };
  });
}

/**
 * Places a paid order. `lines` is [{ variantId, qty }]. Stock is checked and reduced,
 * and referral progress is credited, all in one transaction.
 */
function placeOrder(db, user, lines, options = {}) {
  if (!Array.isArray(lines) || lines.length>100) throw new RuleError('invalid_input');
  if (!lines.length) throw new RuleError('empty_cart');
  const tx = db.transaction(() => {
    if(options.requestKey) {
      const existing=db.prepare('SELECT id FROM orders WHERE user_id=? AND request_key=?').get(user.id,options.requestKey);
      if(existing) return existing.id;
    }
    if(options.ref) applyReferral(db,user.id,options.ref);
    user=db.prepare('SELECT * FROM users WHERE id=?').get(user.id);
    const items = lines.map(l => {
      const v = db.prepare(`SELECT v.*, p.id AS pid FROM variants v JOIN products p ON p.id = v.product_id
                            WHERE v.id = ? AND p.active = 1`).get(l.variantId);
      if (!v) throw new RuleError('invalid_variant');
      if (!Number.isInteger(l.qty) || l.qty < 1 || l.qty > 50) throw new RuleError('invalid_quantity');
      const dec = db.prepare('UPDATE variants SET stock = stock - ? WHERE id = ? AND stock >= ?').run(l.qty, v.id, l.qty);
      if (dec.changes !== 1) throw new RuleError('out_of_stock');
      const pct = bestPromo(db, v.pid);
      return { productId: v.pid, variantId: v.id, qty: l.qty, unitPrice: effectivePrice(v.price_kes, pct), isFree: false };
    });
    const total = items.reduce((a, i) => a + i.unitPrice * i.qty, 0);
    if(total<=0) throw new RuleError('invalid_input');
    const orderId = insertOrder(db, user.id, items, total, {paymentStatus:'pending',status:'awaiting_payment',delivery:options.delivery,requestKey:options.requestKey,paymentRef:options.paymentRef});
    if(options.demo) confirmPayment(db,orderId,`DEMO-${orderId}`,null);
    return orderId;
  });
  return tx();
}

// Writes an order and its lines. Shared by paid checkout and free reward orders.
function insertOrder(db, userId, items, total, options={}) {
  const id = db.prepare('INSERT INTO orders (user_id,total_kes,payment_status,status,delivery,request_key,payment_ref) VALUES (?,?,?,?,?,?,?)').run(userId,total,options.paymentStatus||'free',options.status||'confirmed',options.delivery||'',options.requestKey||null,options.paymentRef||null).lastInsertRowid;
  const ins = db.prepare(`INSERT INTO order_items (order_id, product_id, variant_id, qty, unit_price_kes, is_free)
                          VALUES (?, ?, ?, ?, ?, ?)`);
  for (const i of items) ins.run(id, i.productId, i.variantId, i.qty, i.unitPrice, i.isFree ? 1 : 0);
  return id;
}

function ordersFor(db, userId, lang) {
  const orders = db.prepare('SELECT * FROM orders WHERE user_id = ? ORDER BY id DESC').all(userId);
  return orders.map(o => ({ id: o.id, totalKes: o.total_kes, createdAt: o.created_at, ...orderInfo(o), items: itemsOf(db, o.id, lang) }));
}

function itemsOf(db, orderId, lang) {
  return db.prepare(`SELECT oi.*, p.name_en, p.name_sw, p.name_zh, v.label_en, v.label_sw, v.label_zh
                     FROM order_items oi JOIN products p ON p.id = oi.product_id JOIN variants v ON v.id = oi.variant_id
                     WHERE oi.order_id = ?`).all(orderId).map(i => ({
    productName: pick(lang, 'name', i), variantLabel: pick(lang, 'label', i),
    qty: i.qty, unitPriceKes: i.unit_price_kes, isFree: !!i.is_free,
  }));
}

function orderInfo(o) {return {paymentStatus:o.payment_status,status:o.status,delivery:o.delivery,paymentRef:o.payment_ref};}
function applyReferral(db,userId,code) {
  const u=db.prepare('SELECT * FROM users WHERE id=?').get(userId);
  const r=db.prepare("SELECT id FROM users WHERE referral_code=? AND role='customer'").get(String(code).trim().toUpperCase());
  if(!r||r.id===userId) throw new RuleError('invalid_referral');
  if(u.referred_by===r.id) return;
  if(u.referred_by || db.prepare('SELECT 1 FROM orders WHERE user_id=?').get(userId)) throw new RuleError('referral_locked');
  // Reject circular referral links, while allowing distinct accounts of the same person.
  let parent=r.id; const seen=new Set([userId]);
  while(parent) {if(seen.has(parent)) throw new RuleError('invalid_referral'); seen.add(parent); parent=db.prepare('SELECT referred_by FROM users WHERE id=?').get(parent)?.referred_by;}
  db.prepare('UPDATE users SET referred_by=? WHERE id=?').run(r.id,userId);
}
function confirmPayment(db,id,reference,adminId) {
  return db.transaction(()=>{
    const o=db.prepare('SELECT * FROM orders WHERE id=?').get(id);
    if(!o) throw new RuleError('not_found');
    if(o.payment_status==='paid') {if(o.payment_ref===reference) return id; throw new RuleError('invalid_transition');}
    if(o.payment_status!=='pending'||o.status!=='awaiting_payment') throw new RuleError('invalid_transition');
    if(typeof reference!=='string'||!reference.trim()||reference.length>100) throw new RuleError('invalid_input');
    reference=reference.trim().toUpperCase();
    if(db.prepare("SELECT 1 FROM orders WHERE payment_ref=? AND payment_status='paid'").get(reference)) throw new RuleError('duplicate_payment');
    db.prepare("UPDATE orders SET payment_status='paid',status='confirmed',payment_ref=?,confirmed_by=?,confirmed_at=datetime('now') WHERE id=?").run(reference,adminId,id);
    const buyer=db.prepare('SELECT * FROM users WHERE id=?').get(o.user_id);
    const items=db.prepare('SELECT * FROM order_items WHERE order_id=?').all(id).map(i=>({productId:i.product_id,qty:i.qty,unitPrice:i.unit_price_kes,isFree:!!i.is_free}));
    creditPaidItems(db,buyer,items,id);
    return id;
  })();
}
function updateOrder(db,id,status) {
  return db.transaction(()=>{
    const o=db.prepare('SELECT * FROM orders WHERE id=?').get(id);
    if(!o) throw new RuleError('not_found');
    if(o.status===status) return;
    if(status==='cancelled' && o.payment_status==='pending' && o.status==='awaiting_payment') {
      for(const i of db.prepare('SELECT * FROM order_items WHERE order_id=?').all(id)) db.prepare('UPDATE variants SET stock=stock+? WHERE id=?').run(i.qty,i.variant_id);
      db.prepare("UPDATE orders SET status='cancelled',payment_status='cancelled' WHERE id=?").run(id); return;
    }
    const next={confirmed:'packed',packed:'dispatched',dispatched:'delivered'};
    if(!['paid','free','legacy'].includes(o.payment_status)||next[o.status]!==status) throw new RuleError('invalid_transition');
    db.prepare('UPDATE orders SET status=? WHERE id=?').run(status,id);
  })();
}
module.exports = { orderInfo,applyReferral,confirmPayment,updateOrder, listProducts, placeOrder, insertOrder, ordersFor, itemsOf, LANGS, pick };

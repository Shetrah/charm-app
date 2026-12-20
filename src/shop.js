const { creditPaidItems, RuleError } = require('./referral');
const loyalty = require('./loyalty-test');

const LANGS = ['en', 'sw', 'zh'];
const pick = (lang, base, row) => row[`${base}_${LANGS.includes(lang) ? lang : 'en'}`];

async function bestPromo(db, productId) {
  const r = await db.prepare(`SELECT MAX(pct) AS pct FROM promotions WHERE product_id = ? AND active = 1 AND (starts_at IS NULL OR datetime(starts_at)<=datetime('now')) AND (ends_at IS NULL OR datetime(ends_at)>datetime('now'))`).get(productId);
  return r.pct || 0;
}

function effectivePrice(price, pct) {
  return pct ? Math.round(price * (1 - pct / 100)) : price;
}

async function listProducts(db, lang, { includeInactive = false } = {}) {
  const products = await db.prepare(`SELECT * FROM products ${includeInactive ? '' : 'WHERE active = 1'} ORDER BY id`).all();
  const variants = await db.prepare('SELECT * FROM variants ORDER BY id').all();
  const output = [];
  for (const p of products) {
    const pct = await bestPromo(db, p.id);
    output.push({
      id: p.id,
      slug: p.slug,
      category: p.category,
      active: !!p.active, imageUrl: p.image_url,
      name: pick(lang, 'name', p),
      description: pick(lang, 'desc', p),
      ...(includeInactive ? {
        names: { en: p.name_en, sw: p.name_sw, zh: p.name_zh },
        descriptions: { en: p.desc_en, sw: p.desc_sw, zh: p.desc_zh },
      } : {}),
      promoPct: pct,
      variants: variants.filter(v => v.product_id === p.id).map(v => ({
        id: v.id,
        label: pick(lang, 'label', v),
        priceKes: v.price_kes,
        priceNowKes: effectivePrice(v.price_kes, pct),
        stock: v.stock,
        imageUrl: v.image_url || '',
      })),
    });
  }
  return output;
}

/**
 * Places a paid order. `lines` is [{ variantId, qty }]. Stock is checked and reduced,
 * and referral progress is credited, all in one transaction.
 */
function placeOrder(db, user, lines, options = {}) {
  if (!Array.isArray(lines) || lines.length>100) throw new RuleError('invalid_input');
  if (!lines.length) throw new RuleError('empty_cart');
  const tx = db.transaction(async () => {
    await db.prepare('SELECT id FROM users WHERE id=? FOR UPDATE').get(user.id);
    if(options.requestKey) {
      const existing=await db.prepare('SELECT id FROM orders WHERE user_id=? AND request_key=?').get(user.id,options.requestKey);
      if(existing) return existing.id;
    }
    const cfg = await loyalty.configOf(db);
    let voucher = null;
    if (options.voucherId) {
      voucher = await db.prepare(`SELECT * FROM loyalty_vouchers
        WHERE id=? AND user_id=? AND status='issued'`).get(options.voucherId,user.id);
      if (!voucher || Date.parse(voucher.expires_at) <= Date.now()) throw new RuleError('voucher_invalid');
    }
    if(options.ref) await applyReferral(db,user.id,options.ref);
    user=await db.prepare('SELECT * FROM users WHERE id=?').get(user.id);
    const items = [];
    for (const l of lines) {
      const v = await db.prepare(`SELECT v.*, p.id AS pid FROM variants v JOIN products p ON p.id = v.product_id
                            WHERE v.id = ? AND p.active = 1`).get(l.variantId);
      if (!v) throw new RuleError('invalid_variant');
      if (!Number.isInteger(l.qty) || l.qty < 1 || l.qty > 50) throw new RuleError('invalid_quantity');
      const dec = await db.prepare('UPDATE variants SET stock = stock - ? WHERE id = ? AND stock >= ?').run(l.qty, v.id, l.qty);
      if (dec.changes !== 1) throw new RuleError('out_of_stock');
      const pct = await bestPromo(db, v.pid);
      items.push({ productId: v.pid, variantId: v.id, qty: l.qty, unitPrice: effectivePrice(v.price_kes, pct), isFree: false });
    }
    const subtotal = items.reduce((a, i) => a + i.unitPrice * i.qty, 0);
    let discount = 0;
    const deliveryFee = options.fulfillmentType === 'pickup' ? 0 : (cfg?.delivery_fee_kes || 0);
    if (voucher) {
      if (voucher.reward_type === 'fixed_discount') discount = Math.min(subtotal + deliveryFee, voucher.discount_value);
      else if (voucher.reward_type === 'percentage_discount') discount = Math.min(subtotal, Math.round(subtotal * voucher.discount_value / 100));
      else if (voucher.reward_type === 'free_delivery') discount = deliveryFee;
      else if (voucher.reward_type === 'free_product') {
        const freeVariant = await db.prepare(`SELECT v.* FROM variants v JOIN products p ON p.id=v.product_id
          WHERE v.id=? AND v.product_id=? AND p.active=1`).get(voucher.variant_id,voucher.product_id);
        if (!freeVariant) throw new RuleError('invalid_variant');
        const update = await db.prepare('UPDATE variants SET stock=stock-1 WHERE id=? AND stock>0').run(freeVariant.id);
        if (update.changes !== 1) throw new RuleError('out_of_stock');
        items.push({ productId: voucher.product_id, variantId: freeVariant.id, qty: 1, unitPrice: 0, isFree: true });
      } else throw new RuleError('voucher_invalid');
    }
    const total = Math.max(0, subtotal + deliveryFee - discount);
    const paymentStatus = total === 0 ? 'free' : 'pending';
    const orderId = await insertOrder(db, user.id, items, total, {
      paymentStatus, status: total === 0 ? 'confirmed' : 'awaiting_payment',
      delivery:options.delivery,requestKey:options.requestKey,paymentRef:options.paymentRef,
      fulfillmentType: options.fulfillmentType, pickupLocationId: options.pickupLocationId,
      pickupLocationName: options.pickupLocationName, pickupLocationAddress: options.pickupLocationAddress,
      deliveryPhone: options.deliveryPhone,
      deliveryTown: options.deliveryTown, deliveryAddress: options.deliveryAddress,
      deliveryInstructions: options.deliveryInstructions,
    });
    await db.prepare('UPDATE orders SET delivery_kes=?,discount_kes=? WHERE id=?').run(deliveryFee,discount,orderId);
    if (voucher) {
      const consumed = await db.prepare(`UPDATE loyalty_vouchers SET status='redeemed',order_id=?
        WHERE id=? AND user_id=? AND status='issued'`).run(orderId,voucher.id,user.id);
      if (consumed.changes !== 1) throw new RuleError('voucher_invalid');
    }
    if(options.demo && total > 0) await confirmPayment(db,orderId,`DEMO-${orderId}`,null);
    return orderId;
  });
  return tx();
}

// Writes an order and its lines. Shared by paid checkout and free reward orders.
async function insertOrder(db, userId, items, total, options={}) {
  const id = (await db.prepare(`INSERT INTO orders
    (user_id,total_kes,payment_status,status,delivery,request_key,payment_ref,fulfillment_type,pickup_location_id,pickup_location_name,pickup_location_address,delivery_phone,delivery_town,delivery_address,delivery_instructions)
    VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?) RETURNING id`).get(
      userId,total,options.paymentStatus||'free',options.status||'confirmed',options.delivery||'',options.requestKey||null,options.paymentRef||null,
      options.fulfillmentType || 'delivery', options.pickupLocationId || null, options.pickupLocationName || '',
      options.pickupLocationAddress || '',
      options.deliveryPhone || '', options.deliveryTown || '', options.deliveryAddress || '', options.deliveryInstructions || '')).id;
  const ins = db.prepare(`INSERT INTO order_items
    (order_id, product_id, variant_id, variant_label_en, variant_label_sw, variant_label_zh, qty, unit_price_kes, is_free)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`);
  for (const i of items) {
    const variant = await db.prepare('SELECT label_en,label_sw,label_zh FROM variants WHERE id=?').get(i.variantId);
    if (!variant) throw new RuleError('invalid_variant');
    await ins.run(id, i.productId, i.variantId, variant.label_en, variant.label_sw, variant.label_zh,
      i.qty, i.unitPrice, i.isFree ? 1 : 0);
  }
  return id;
}

async function ordersFor(db, userId, lang) {
  const orders = await db.prepare('SELECT * FROM orders WHERE user_id = ? ORDER BY id DESC').all(userId);
  const result = [];
  for (const o of orders) result.push({ id: o.id, totalKes: o.total_kes, deliveryKes: o.delivery_kes || 0, discountKes: o.discount_kes || 0, createdAt: o.created_at, ...orderInfo(o), items: await itemsOf(db, o.id, lang) });
  return result;
}

async function itemsOf(db, orderId, lang) {
  return (await db.prepare(`SELECT oi.*, p.name_en, p.name_sw, p.name_zh,
                       v.label_en AS current_label_en, v.label_sw AS current_label_sw, v.label_zh AS current_label_zh
                     FROM order_items oi JOIN products p ON p.id = oi.product_id LEFT JOIN variants v ON v.id = oi.variant_id
                     WHERE oi.order_id = ?`).all(orderId)).map(i => ({
    productName: pick(lang, 'name', i),
    variantLabel: i[`variant_label_${LANGS.includes(lang) ? lang : 'en'}`] || pick(lang, 'current_label', i),
    qty: i.qty, unitPriceKes: i.unit_price_kes, isFree: !!i.is_free,
  }));
}

function orderInfo(o) {return {paymentStatus:o.payment_status,status:o.status,delivery:o.delivery,paymentRef:o.payment_ref,
  fulfillmentType:o.fulfillment_type || 'delivery', pickupLocationId:o.pickup_location_id || null,
  pickupLocationName:o.pickup_location_name || '', pickupLocationAddress:o.pickup_location_address || '', deliveryPhone:o.delivery_phone || '',
  deliveryTown:o.delivery_town || '', deliveryAddress:o.delivery_address || '',
  deliveryInstructions:o.delivery_instructions || ''};}
async function applyReferral(db,userId,code) {
  const u=await db.prepare('SELECT * FROM users WHERE id=?').get(userId);
  const r=await db.prepare("SELECT id FROM users WHERE referral_code=? AND role='customer'").get(String(code).trim().toUpperCase());
  if(!r||r.id===userId) throw new RuleError('invalid_referral');
  if(u.referred_by===r.id) return;
  if(u.referred_by || await db.prepare('SELECT 1 FROM orders WHERE user_id=?').get(userId)) throw new RuleError('referral_locked');
  // Reject circular referral links, while allowing distinct accounts of the same person.
  let parent=r.id; const seen=new Set([userId]);
  while(parent) {if(seen.has(parent)) throw new RuleError('invalid_referral'); seen.add(parent); parent=(await db.prepare('SELECT referred_by FROM users WHERE id=?').get(parent))?.referred_by;}
  await db.prepare('UPDATE users SET referred_by=? WHERE id=?').run(r.id,userId);
}
async function confirmPayment(db,id,reference,adminId) {
  return db.transaction(async ()=>{
    const o=await db.prepare('SELECT * FROM orders WHERE id=? FOR UPDATE').get(id);
    if(!o) throw new RuleError('not_found');
    if(o.payment_status==='paid') {if(o.payment_ref===reference) return id; throw new RuleError('invalid_transition');}
    if(o.payment_status!=='pending'||o.status!=='awaiting_payment') throw new RuleError('invalid_transition');
    if(typeof reference!=='string'||!reference.trim()||reference.length>100) throw new RuleError('invalid_input');
    reference=reference.trim().toUpperCase();
    if(await db.prepare("SELECT 1 FROM orders WHERE payment_ref=? AND payment_status='paid'").get(reference)) throw new RuleError('duplicate_payment');
    try {
      await db.prepare("UPDATE orders SET payment_status='paid',status='confirmed',payment_ref=?,confirmed_by=?,confirmed_at=CURRENT_TIMESTAMP WHERE id=?").run(reference,adminId,id);
    } catch (error) {
      if (error.code === '23505' && error.constraint === 'confirmed_payment_ref') throw new RuleError('duplicate_payment');
      throw error;
    }
    const buyer=await db.prepare('SELECT * FROM users WHERE id=?').get(o.user_id);
    const items=(await db.prepare('SELECT * FROM order_items WHERE order_id=?').all(id)).map(i=>({productId:i.product_id,qty:i.qty,unitPrice:i.unit_price_kes,isFree:!!i.is_free}));
    await creditPaidItems(db,buyer,items,id);
    await loyalty.awardOrder(db,id);
    return id;
  })();
}
async function updateOrder(db,id,status) {
  return db.transaction(async ()=>{
    const o=await db.prepare('SELECT * FROM orders WHERE id=? FOR UPDATE').get(id);
    if(!o) throw new RuleError('not_found');
    if(o.status===status) return;
    if(status==='cancelled' && o.payment_status==='pending' && o.status==='awaiting_payment') {
      for(const i of await db.prepare('SELECT * FROM order_items WHERE order_id=?').all(id)) await db.prepare('UPDATE variants SET stock=stock+? WHERE id=?').run(i.qty,i.variant_id);
      await db.prepare(`UPDATE loyalty_vouchers SET status=CASE WHEN expires_at>CURRENT_TIMESTAMP THEN 'issued' ELSE 'expired' END,order_id=NULL
        WHERE order_id=? AND status='redeemed'`).run(id);
      await db.prepare("UPDATE orders SET status='cancelled',payment_status='cancelled' WHERE id=?").run(id); return;
    }
    const next={confirmed:'packed',packed:'dispatched',dispatched:'delivered'};
    if(!['paid','free','legacy'].includes(o.payment_status)||next[o.status]!==status) throw new RuleError('invalid_transition');
    await db.prepare('UPDATE orders SET status=? WHERE id=?').run(status,id);
    if (status === 'delivered') {
      await db.prepare("UPDATE loyalty_ledger SET status='posted' WHERE order_id=? AND status='pending' AND points_delta>0").run(id);
    }
  })();
}
module.exports = { orderInfo,applyReferral,confirmPayment,updateOrder, listProducts, placeOrder, insertOrder, ordersFor, itemsOf, LANGS, pick };

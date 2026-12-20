const { throwIfError } = require('./supabase-db');

const LANGS = ['en', 'sw', 'zh'];
const pick = (lang, base, row) => row[`${base}_${LANGS.includes(lang) ? lang : 'en'}`];

function effectivePrice(price, pct) {
  return pct ? Math.round(price * (1 - pct / 100)) : price;
}

async function listProducts(db, lang, { includeInactive = false } = {}) {
  let productQuery = db.from('products').select('*').order('id');
  if (!includeInactive) productQuery = productQuery.eq('active', 1);
  const [products, variants, promotions] = await Promise.all([
    productQuery,
    db.from('variants').select('*').order('id'),
    db.from('promotions').select('*').eq('active', 1),
  ]);
  const productRows = throwIfError(products);
  const variantRows = throwIfError(variants);
  const promotionRows = throwIfError(promotions);
  const now = Date.now();
  return productRows.map(product => {
    const pct = promotionRows
      .filter(promo => promo.product_id === product.id &&
        (!promo.starts_at || Date.parse(promo.starts_at) <= now) &&
        (!promo.ends_at || Date.parse(promo.ends_at) > now))
      .reduce((max, promo) => Math.max(max, promo.pct), 0);
    return {
      id: product.id,
      slug: product.slug,
      category: product.category,
      active: !!product.active,
      imageUrl: product.image_url,
      name: pick(lang, 'name', product),
      description: pick(lang, 'desc', product),
      ...{
        names: {
          en: product.name_en,
          sw: product.name_sw,
          zh: product.name_zh,
        },
        descriptions: {
          en: product.desc_en,
          sw: product.desc_sw,
          zh: product.desc_zh,
        },
      },
      promoPct: pct,
      variants: variantRows.filter(variant => variant.product_id === product.id).map(variant => ({
        id: variant.id,
        groupName: variant.group_name || '',
        label: pick(lang, 'label', variant),
        labels: { en: variant.label_en, sw: variant.label_sw, zh: variant.label_zh },
        priceKes: variant.price_kes,
        priceNowKes: effectivePrice(variant.price_kes, pct),
        stock: variant.stock,
        imageUrl: variant.image_url || '',
      })),
    };
  });
}

async function placeOrder(db, user, lines, options = {}) {
  if (!Array.isArray(lines) || lines.length === 0 || lines.length > 100) {
    const error = new Error(lines.length === 0 ? 'empty_cart' : 'invalid_input');
    error.code = error.message;
    throw error;
  }
  const result = await db.rpc('place_order_with_voucher', {
    p_user_id: user.id,
    p_lines: lines,
    p_delivery: options.delivery,
    p_request_key: options.requestKey,
    p_ref: options.ref || null,
    p_payment_ref: options.paymentRef || null,
    p_demo: !!options.demo,
    p_voucher_id: options.voucherId || null,
    p_fulfillment_type: options.fulfillmentType || 'delivery',
  });
  return throwIfError(result);
}

function orderInfo(order) {
  return {
    paymentStatus: order.payment_status,
    status: order.status,
    delivery: order.delivery,
    paymentRef: order.payment_ref,
    deliveryKes: Number(order.delivery_kes || 0),
    discountKes: Number(order.discount_kes || 0),
    fulfillmentType: order.fulfillment_type || 'delivery',
    pickupLocationId: order.pickup_location_id || null,
    pickupLocationName: order.pickup_location_name || '',
    pickupLocationAddress: order.pickup_location_address || '',
    deliveryPhone: order.delivery_phone || '',
    deliveryTown: order.delivery_town || '',
    deliveryAddress: order.delivery_address || '',
    deliveryInstructions: order.delivery_instructions || '',
  };
}

async function itemsOf(db, orderId, lang) {
  const items = throwIfError(await db.from('order_items').select('*').eq('order_id', orderId));
  if (!items.length) return [];
  const productIds = [...new Set(items.map(item => item.product_id))];
  const variantIds = [...new Set(items.map(item => item.variant_id).filter(id => id != null))];
  const [products, variants] = await Promise.all([
    db.from('products').select('id,name_en,name_sw,name_zh').in('id', productIds),
    variantIds.length
      ? db.from('variants').select('id,label_en,label_sw,label_zh,group_name,image_url').in('id', variantIds)
      : Promise.resolve({ data: [], error: null }),
  ]);
  const productById = new Map(throwIfError(products).map(row => [row.id, row]));
  const variantById = new Map(throwIfError(variants).map(row => [row.id, row]));
  return items.map(item => ({
    productName: item[`product_name_${LANGS.includes(lang)?lang:'en'}`] || pick(lang, 'name', productById.get(item.product_id)),
    productId: item.product_id,
    variantId: item.variant_reference || item.variant_id,
    fragrance: item.fragrance_snapshot || variantById.get(item.variant_id)?.group_name || '',
    imageUrl: item.image_snapshot || variantById.get(item.variant_id)?.image_url || '',
    variantLabel: item[`variant_label_${LANGS.includes(lang) ? lang : 'en'}`] ||
      (variantById.has(item.variant_id) ? pick(lang, 'label', variantById.get(item.variant_id)) : ''),
    qty: item.qty,
    unitPriceKes: item.unit_price_kes,
    isFree: !!item.is_free,
  }));
}

async function ordersFor(db, userId, lang) {
  const orders = throwIfError(await db.from('orders').select('*').eq('user_id', userId).order('id', { ascending: false }));
  return Promise.all(orders.map(async order => ({
    id: order.id,
    totalKes: order.total_kes,
    deliveryKes: Number(order.delivery_kes || 0),
    discountKes: Number(order.discount_kes || 0),
    createdAt: order.created_at,
    ...orderInfo(order),
    items: await itemsOf(db, order.id, lang),
  })));
}

async function rewardState(db, userId, productId) {
  const [settings, progressResult, userResult, paidOrders] = await Promise.all([
    require('./supabase-db').productSettings(db, productId),
    db.from('progress').select('own_count,ref_count').eq('user_id', userId).eq('product_id', productId).maybeSingle(),
    db.from('users').select('rewards_claimed').eq('id', userId).single(),
    db.from('orders').select('id').eq('user_id', userId).eq('payment_status', 'paid'),
  ]);
  const progress = throwIfError(progressResult) || { own_count: 0, ref_count: 0 };
  const user = throwIfError(userResult);
  const orders = throwIfError(paidOrders);
  const orderIds = orders.map(order => order.id);
  let eligible = false;
  if (orderIds.length) {
    const purchase = await db.from('order_items').select('id').eq('product_id', productId)
      .eq('is_free', 0).in('order_id', orderIds).limit(1);
    eligible = throwIfError(purchase).length > 0;
  }
  const own = settings.ownCounts ? progress.own_count : 0;
  const referred = progress.ref_count;
  const available = settings.mixed
    ? Math.floor((own + referred) / settings.required)
    : Math.floor(own / settings.required) + Math.floor(referred / settings.required);
  const capped = !!settings.maxRewards && user.rewards_claimed >= settings.maxRewards;
  return {
    own,
    referred,
    count: settings.mixed ? own + referred : Math.max(own, referred),
    required: settings.required,
    rewardUnits: settings.rewardUnits,
    eligible,
    enabled: settings.enabled,
    ownCounts: settings.ownCounts,
    mixed: settings.mixed,
    capped,
    available: eligible && settings.enabled && !capped
      ? Math.min(available, settings.maxRewards ? settings.maxRewards - user.rewards_claimed : available)
      : 0,
  };
}

async function claimReward(db, values) {
  const result = await db.rpc('claim_reward', {
    p_user_id: values.userId,
    p_product_id: values.productId,
    p_variant_id: values.variantId,
    p_delivery: values.delivery,
    p_request_key: values.requestKey,
    p_source: values.source || null,
  });
  return throwIfError(result);
}

async function confirmPayment(db, orderId, reference, adminId) {
  return throwIfError(await db.rpc('confirm_payment', {
    p_order_id: orderId,
    p_reference: reference,
    p_admin_id: adminId,
  }));
}

async function updateOrder(db, orderId, status, adminId = null) {
  return throwIfError(await db.rpc('update_order_status', {
    p_order_id: orderId,
    p_status: status,
    p_admin_id: adminId,
  }));
}

module.exports = {
  LANGS, claimReward, confirmPayment, itemsOf, listProducts, orderInfo,
  ordersFor, placeOrder, pick, rewardState, updateOrder,
};

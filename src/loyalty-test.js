const crypto = require('node:crypto');
const { RuleError } = require('./referral');

const nowIso = () => new Date().toISOString();
const addDays = (days, from = new Date()) => new Date(from.getTime() + days * 864e5)
  .toISOString().replace('T', ' ').replace('Z', '');

async function configOf(db) {
  return db.prepare('SELECT * FROM loyalty_configuration WHERE singleton=1').get();
}

async function addEntry(db, values) {
  if (!values.points) return;
  await db.prepare(`INSERT OR IGNORE INTO loyalty_ledger
    (user_id,points_delta,entry_type,status,description,order_id,related_user_id,expires_at,idempotency_key)
    VALUES(?,?,?,?,?,?,?,?,?)`).run(
    values.userId, values.points, values.type, values.status || 'posted',
    values.description || '', values.orderId ?? null, values.relatedUserId ?? null,
    values.expiresAt ?? null, values.key,
  );
}

async function notify(db, userId, kind, title, message) {
  await db.prepare('INSERT INTO loyalty_notifications(user_id,kind,title,message) VALUES(?,?,?,?)')
    .run(userId, kind, title, message);
}

async function trackReferral(db, referredId, cfg) {
  if (!cfg.enabled) return null;
  const referred = await db.prepare('SELECT id,referred_by,created_at FROM users WHERE id=? AND role=\'customer\'').get(referredId);
  if (!referred?.referred_by) return null;
  const existing = await db.prepare('SELECT * FROM loyalty_referrals WHERE referred_id=?').get(referredId);
  if (existing) return existing;
  const referrer = await db.prepare('SELECT id FROM users WHERE id=? AND role=\'customer\'').get(referred.referred_by);
  if (!referrer) return null;
  const id = (await db.prepare('INSERT INTO loyalty_referrals(referrer_id,referred_id) VALUES(?,?) RETURNING id')
    .get(referrer.id, referred.id)).id;
  if (cfg.referral_qualification === 'registration') {
    const earned = await db.prepare(`SELECT COUNT(*) AS n FROM loyalty_referrals
      WHERE referrer_id=? AND status='rewarded'`).get(referrer.id);
    if (!cfg.referral_max_per_customer || earned.n < cfg.referral_max_per_customer) {
      await db.prepare("UPDATE loyalty_referrals SET status='rewarded',qualified_at=CURRENT_TIMESTAMP WHERE id=?").run(id);
      const expiry = cfg.points_expire_days ? addDays(cfg.points_expire_days) : null;
      await addEntry(db, { userId: referrer.id, points: cfg.referrer_points, type: 'referral', description: 'Referral registration', key: `referral-registration:referrer:${referred.id}`, relatedUserId: referred.id, expiresAt: expiry });
      await addEntry(db, { userId: referred.id, points: cfg.referred_points, type: 'referral', description: 'Referral welcome', key: `referral-registration:referred:${referred.id}`, relatedUserId: referrer.id, expiresAt: expiry });
      await notify(db, referrer.id, 'referral', 'Referral joined', 'A customer joined using your referral code.');
      const rules = await db.prepare(`SELECT * FROM loyalty_rules WHERE active=1 AND event_type='referral_registration'
        AND (starts_at IS NULL OR starts_at<=CURRENT_TIMESTAMP) AND (ends_at IS NULL OR ends_at>CURRENT_TIMESTAMP)`).all();
      for (const rule of rules) {
        await addEntry(db, { userId: referrer.id, points: Math.round(rule.points * rule.multiplier), type: 'referral', description: rule.name, key: `referral-registration-rule:${referred.id}:${rule.id}`, relatedUserId: referred.id, expiresAt: expiry });
      }
    } else {
      await db.prepare("UPDATE loyalty_referrals SET status='qualified' WHERE id=? AND status='registered'").run(id);
    }
  }
  return db.prepare('SELECT * FROM loyalty_referrals WHERE id=?').get(id);
}

async function awardRegistration(db, userId) {
  const cfg = await configOf(db);
  if (!cfg?.enabled) return;
  const user = await db.prepare('SELECT role,loyalty_suspended FROM users WHERE id=?').get(userId);
  if (!user || user.role !== 'customer' || user.loyalty_suspended) return;
  const expiry = cfg.points_expire_days ? addDays(cfg.points_expire_days) : null;
  await addEntry(db, { userId, points: cfg.registration_points, type: 'registration', description: 'Welcome points', key: `registration:${userId}`, expiresAt: expiry });
  if (cfg.registration_points > 0) await notify(db, userId, 'points', 'Welcome points', 'Points have been added to your Sokogo wallet.');
  const rules = await db.prepare(`SELECT * FROM loyalty_rules WHERE active=1 AND event_type='registration'
    AND (starts_at IS NULL OR starts_at<=CURRENT_TIMESTAMP) AND (ends_at IS NULL OR ends_at>CURRENT_TIMESTAMP)`).all();
  for (const rule of rules) {
    await addEntry(db, { userId, points: Math.round(rule.points * rule.multiplier), type: 'registration', description: rule.name, key: `registration-rule:${userId}:${rule.id}`, expiresAt: expiry });
  }
  await trackReferral(db, userId, cfg);
}

async function awardOrder(db, orderId) {
  const order = await db.prepare('SELECT * FROM orders WHERE id=?').get(orderId);
  if (!order || order.payment_status !== 'paid') return;
  const cfg = await configOf(db);
  const buyer = await db.prepare('SELECT * FROM users WHERE id=?').get(order.user_id);
  if (!cfg?.enabled || !buyer || buyer.loyalty_suspended) return;
  const status = cfg.purchase_qualification === 'delivery' && order.status !== 'delivered' ? 'pending' : 'posted';
  const expiry = cfg.points_expire_days ? addDays(cfg.points_expire_days) : null;
  const previous = await db.prepare(`SELECT COUNT(*) AS n FROM orders
    WHERE user_id=? AND payment_status='paid' AND status<>'refunded' AND id<>?`).get(buyer.id, order.id);
  const subtotal = Math.max(0, order.total_kes - (order.delivery_kes || 0));
  const points = Math.floor(subtotal / cfg.earn_spend_kes) * cfg.earn_points + cfg.purchase_bonus_points;
  await addEntry(db, { userId: buyer.id, points, type: 'purchase', description: `Purchase order #${order.id}`, key: `purchase:${order.id}`, status, orderId, expiresAt: expiry });
  if (!previous.n) {
    await addEntry(db, { userId: buyer.id, points: cfg.first_purchase_points, type: 'first_purchase', description: 'First purchase bonus', key: `first-purchase:${buyer.id}`, status, orderId, expiresAt: expiry });
    const firstPurchaseRules = await db.prepare(`SELECT * FROM loyalty_rules WHERE active=1 AND event_type='first_purchase'
      AND ? >= min_order_kes AND (product_id IS NULL OR product_id IN (SELECT product_id FROM order_items WHERE order_id=? AND is_free=0))
      AND (category IS NULL OR category IN (SELECT p.category FROM order_items i JOIN products p ON p.id=i.product_id WHERE i.order_id=? AND i.is_free=0))
      AND (starts_at IS NULL OR starts_at<=CURRENT_TIMESTAMP) AND (ends_at IS NULL OR ends_at>CURRENT_TIMESTAMP)`).all(order.total_kes, order.id, order.id);
    for (const rule of firstPurchaseRules) {
      await addEntry(db, { userId: buyer.id, points: Math.round(rule.points * rule.multiplier), type: 'first_purchase', description: rule.name, key: `first-purchase-rule:${order.id}:${rule.id}`, status, orderId, expiresAt: expiry });
    }
  }

  const items = await db.prepare(`SELECT oi.product_id,oi.qty,oi.unit_price_kes,p.category
    FROM order_items oi JOIN products p ON p.id=oi.product_id
    WHERE oi.order_id=? AND oi.is_free=0 AND oi.unit_price_kes>0`).all(order.id);
  for (const item of items) {
    const rules = await db.prepare(`SELECT * FROM loyalty_rules WHERE active=1 AND event_type='purchase'
      AND (product_id IS NULL OR product_id=?) AND (category IS NULL OR category=?)
      AND ? >= min_order_kes AND (starts_at IS NULL OR starts_at<=CURRENT_TIMESTAMP)
      AND (ends_at IS NULL OR ends_at>CURRENT_TIMESTAMP)`).all(item.product_id, item.category, order.total_kes);
    for (const rule of rules) {
      const bonus = Math.floor(item.unit_price_kes * item.qty / cfg.earn_spend_kes * cfg.earn_points * (rule.multiplier - 1));
      const prior = await db.prepare("SELECT COUNT(*) AS n FROM loyalty_ledger WHERE order_id=? AND entry_type='purchase'").get(order.id);
      await addEntry(db, { userId: buyer.id, points: Math.round(rule.points * rule.multiplier) + bonus, type: 'purchase', description: rule.name, key: `purchase-rule:${order.id}:${item.product_id}:${prior.n}`, status, orderId, expiresAt: expiry });
    }
    const campaigns = await db.prepare(`SELECT * FROM loyalty_campaigns WHERE active=1
      AND (product_id IS NULL OR product_id=?) AND (category IS NULL OR category=?)
      AND (starts_at IS NULL OR starts_at<=CURRENT_TIMESTAMP) AND (ends_at IS NULL OR ends_at>CURRENT_TIMESTAMP)`)
      .all(item.product_id, item.category);
    for (const campaign of campaigns) {
      const bonus = campaign.bonus_points + Math.floor(item.unit_price_kes * item.qty / cfg.earn_spend_kes * cfg.earn_points * (campaign.multiplier - 1));
      const prior = await db.prepare("SELECT COUNT(*) AS n FROM loyalty_ledger WHERE order_id=? AND entry_type='campaign'").get(order.id);
      await addEntry(db, { userId: buyer.id, points: bonus, type: 'campaign', description: campaign.name, key: `campaign:${order.id}:${item.product_id}:${prior.n}`, status, orderId, expiresAt: expiry });
    }
  }

  if (cfg.referral_qualification === 'first_purchase' && buyer.referred_by &&
      order.total_kes >= cfg.referral_min_order_kes) {
    let referral = await db.prepare('SELECT * FROM loyalty_referrals WHERE referred_id=?').get(buyer.id);
    if (!referral) referral = await trackReferral(db, buyer.id, cfg);
    if (referral && cfg.referral_valid_days &&
        Date.parse(referral.created_at) + cfg.referral_valid_days * 864e5 < Date.now()) {
      await db.prepare("UPDATE loyalty_referrals SET status='expired' WHERE id=?").run(referral.id);
      referral.status = 'expired';
    }
    if (referral?.status === 'registered') {
      const earned = await db.prepare(`SELECT COUNT(*) AS n FROM loyalty_referrals WHERE referrer_id=? AND status='rewarded'`)
        .get(referral.referrer_id);
      const statusValue = cfg.referral_max_per_customer && earned.n >= cfg.referral_max_per_customer ? 'qualified' : 'rewarded';
      await db.prepare('UPDATE loyalty_referrals SET status=?,order_id=?,qualified_at=CURRENT_TIMESTAMP WHERE id=?')
        .run(statusValue, order.id, referral.id);
      if (statusValue === 'rewarded') {
          await addEntry(db, { userId: referral.referrer_id, points: cfg.referrer_points, type: 'referral', description: 'Qualified referral', key: `referral-order:referrer:${buyer.id}`, status, orderId, relatedUserId: buyer.id, expiresAt: expiry });
          await addEntry(db, { userId: buyer.id, points: cfg.referred_points, type: 'referral', description: 'First purchase referral bonus', key: `referral-order:referred:${buyer.id}`, status, orderId, relatedUserId: referral.referrer_id, expiresAt: expiry });
          await notify(db, referral.referrer_id, 'referral', 'Referral qualified', 'A referred customer completed a qualifying purchase.');
          const referralRules = await db.prepare(`SELECT * FROM loyalty_rules WHERE active=1 AND event_type='referral_purchase'
            AND ? >= min_order_kes AND (product_id IS NULL OR product_id IN (SELECT product_id FROM order_items WHERE order_id=? AND is_free=0))
            AND (category IS NULL OR category IN (SELECT p.category FROM order_items i JOIN products p ON p.id=i.product_id WHERE i.order_id=? AND i.is_free=0))
            AND (starts_at IS NULL OR starts_at<=CURRENT_TIMESTAMP) AND (ends_at IS NULL OR ends_at>CURRENT_TIMESTAMP)`).all(order.total_kes, order.id, order.id);
          for (const rule of referralRules) {
            await addEntry(db, { userId: referral.referrer_id, points: Math.round(rule.points * rule.multiplier), type: 'referral', description: rule.name, key: `referral-purchase-rule:${order.id}:${rule.id}`, status, orderId, relatedUserId: buyer.id, expiresAt: expiry });
          }
      }
    }
  }
  if (points > 0) await notify(db, buyer.id, 'points', 'Points earned', 'Your order has added points to your Sokogo wallet.');
}

async function expirePoints(db, userId) {
  const entries = await db.prepare(`SELECT id,user_id,points_delta FROM loyalty_ledger
    WHERE user_id=? AND status='posted' AND points_delta>0
      AND expires_at IS NOT NULL AND expires_at<=CURRENT_TIMESTAMP`).all(userId);
  for (const entry of entries) {
    await addEntry(db, { userId, points: -entry.points_delta, type: 'expiry', description: 'Expired points', key: `expiry:${entry.id}` });
  }
  await db.prepare("UPDATE loyalty_vouchers SET status='expired' WHERE user_id=? AND status='issued' AND expires_at<=CURRENT_TIMESTAMP").run(userId);
}

async function wallet(db, userId) {
  await expirePoints(db, userId);
  const [user, cfg, ledger, vouchers, referrals] = await Promise.all([
    db.prepare('SELECT loyalty_suspended FROM users WHERE id=?').get(userId),
    configOf(db),
    db.prepare('SELECT id,points_delta,entry_type,status,description,created_at,expires_at FROM loyalty_ledger WHERE user_id=? ORDER BY id DESC LIMIT 50').all(userId),
    db.prepare(`SELECT id,code,reward_name,reward_type,discount_value,status,expires_at FROM loyalty_vouchers
      WHERE user_id=? AND status IN ('issued','redeemed') ORDER BY id DESC`).all(userId),
    db.prepare(`SELECT u.name,r.status,r.created_at FROM loyalty_referrals r
      JOIN users u ON u.id=r.referred_id WHERE r.referrer_id=? ORDER BY r.id DESC`).all(userId),
  ]);
  const sums = await db.prepare(`SELECT
    COALESCE(SUM(CASE WHEN status='posted' THEN points_delta ELSE 0 END),0) AS balance,
    COALESCE(SUM(CASE WHEN status='pending' AND points_delta>0 THEN points_delta ELSE 0 END),0) AS pending
    FROM loyalty_ledger WHERE user_id=?`).get(userId);
  return {
    enabled: !!cfg.enabled, suspended: !!user.loyalty_suspended,
    balance: Math.max(0, sums.balance), pending: sums.pending,
    ledger: ledger.map(row => ({ id: row.id, points: row.points_delta, type: row.entry_type, status: row.status, description: row.description, createdAt: row.created_at, expiresAt: row.expires_at })),
    vouchers: vouchers.map(row => ({ id: row.id, code: row.code, name: row.reward_name, type: row.reward_type, value: row.discount_value, status: row.status, expiresAt: row.expires_at })),
    referrals: referrals.map(row => ({ name: row.name, status: row.status, createdAt: row.created_at })),
    notifications: await db.prepare('SELECT id,kind,title,message,read_at AS readAt,created_at AS createdAt FROM loyalty_notifications WHERE user_id=? ORDER BY id DESC LIMIT 30').all(userId),
  };
}

async function redeem(db, userId, rewardId, variantId, requestKey) {
  return db.transaction(async () => {
    await db.prepare('SELECT id FROM users WHERE id=? FOR UPDATE').get(userId);
    const previous = await db.prepare('SELECT * FROM loyalty_vouchers WHERE user_id=? AND request_key=?').get(userId, requestKey);
    if (previous) {
      if (previous.reward_id !== rewardId) throw new RuleError('invalid_input');
      return previous;
    }
    const cfg = await configOf(db);
    if (!cfg.enabled) throw new RuleError('loyalty_paused');
    const user = await db.prepare('SELECT loyalty_suspended FROM users WHERE id=?').get(userId);
    if (user.loyalty_suspended) throw new RuleError('forbidden');
    const reward = await db.prepare('SELECT * FROM loyalty_rewards WHERE id=? AND active=1').get(rewardId);
    if (!reward) throw new RuleError('not_found');
    const count = await db.prepare("SELECT COUNT(*) AS n FROM loyalty_ledger WHERE user_id=? AND entry_type='redemption'").get(userId);
    if (cfg.max_redemptions_per_user && count.n >= cfg.max_redemptions_per_user) throw new RuleError('redemption_limit');
    if (reward.inventory_limit) {
      const issued = await db.prepare("SELECT COUNT(*) AS n FROM loyalty_vouchers WHERE reward_id=? AND status<>'cancelled'").get(reward.id);
      if (issued.n >= reward.inventory_limit) throw new RuleError('reward_sold_out');
    }
    if (reward.reward_type === 'free_product') {
      const variant = await db.prepare('SELECT id FROM variants WHERE id=? AND product_id=? AND stock>0').get(variantId, reward.product_id);
      if (!variant) throw new RuleError('invalid_variant');
    } else if (variantId != null) throw new RuleError('invalid_input');
    await expirePoints(db, userId);
    const sums = await db.prepare(`SELECT COALESCE(SUM(CASE WHEN status='posted' THEN points_delta ELSE 0 END),0) AS balance
      FROM loyalty_ledger WHERE user_id=?`).get(userId);
    if (Math.max(0, sums.balance) < reward.points_cost) throw new RuleError('insufficient_points');
    const code = `CH${crypto.randomBytes(7).toString('hex').toUpperCase()}`;
    const expiresAt = addDays(reward.valid_days);
    const voucher = await db.prepare(`INSERT INTO loyalty_vouchers
      (user_id,reward_id,code,reward_name,reward_type,discount_value,product_id,variant_id,request_key,expires_at)
      VALUES(?,?,?,?,?,?,?,?,?,?) RETURNING *`).get(
      userId, reward.id, code, reward.name, reward.reward_type, reward.discount_value,
      reward.product_id, variantId || null, requestKey, expiresAt,
    );
    await addEntry(db, { userId, points: -reward.points_cost, type: 'redemption', description: `Redeemed: ${reward.name}`, key: `redeem:${userId}:${requestKey}` });
    await notify(db, userId, 'reward', 'Reward redeemed', 'Your reward voucher is ready to use.');
    return voucher;
  })();
}

async function refundOrder(db, orderId) {
  await db.transaction(async () => {
    await db.prepare("UPDATE loyalty_ledger SET status='void' WHERE order_id=? AND status='pending' AND points_delta>0").run(orderId);
    const entries = await db.prepare(`SELECT * FROM loyalty_ledger
      WHERE order_id=? AND status='posted' AND points_delta>0
      AND entry_type IN ('purchase','first_purchase','referral','campaign')`).all(orderId);
    for (const entry of entries) {
      await addEntry(db, { userId: entry.user_id, points: -entry.points_delta, type: 'reversal', description: `Refund reversal for order #${orderId}`, key: `refund:${entry.id}`, orderId });
    }
  })();
}

function publicVoucher(row) {
  return {
    id: row.id, userId: row.user_id, rewardId: row.reward_id, code: row.code,
    rewardName: row.reward_name, rewardType: row.reward_type, discountValue: row.discount_value,
    productId: row.product_id, variantId: row.variant_id, requestKey: row.request_key,
    status: row.status, orderId: row.order_id, expiresAt: row.expires_at,
  };
}

module.exports = {
  addEntry, awardOrder, awardRegistration, configOf, notify, publicVoucher,
  redeem, refundOrder, trackReferral, wallet,
};

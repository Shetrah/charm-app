process.env.NODE_ENV = 'test';
process.env.CHARM_DEMO_PAYMENTS = '0';
process.env.ADMIN_EMAIL = 'admin@loyalty.test';
process.env.ADMIN_PASSWORD = 'password-123456';

const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { createApp } = require('../src/sqlite-test-server');

let server;
let db;
let base;
let userSequence = 0;

before(async () => {
  const instance = await createApp({ dbFile: ':memory:' });
  db = instance.db;
  server = instance.app.listen(0);
  await new Promise(resolve => server.once('listening', resolve));
  base = `http://127.0.0.1:${server.address().port}`;
});

after(async () => {
  await new Promise(resolve => server.close(resolve));
  await db.close();
});

function client() {
  let cookie = '';
  return async (method, url, body) => {
    const response = await fetch(base + url, {
      method,
      headers: { 'content-type': 'application/json', cookie },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    if (response.headers.has('set-cookie')) cookie = response.headers.get('set-cookie').split(';')[0];
    return { status: response.status, data: await response.json() };
  };
}

async function customer(ref) {
  const api = client();
  const index = ++userSequence;
  const response = await api('POST', '/api/auth/register', {
    name: `Loyalty User ${index}`,
    email: `loyalty${index}@test.local`,
    password: 'password123',
    ref,
  });
  assert.equal(response.status, 201);
  return { api, user: response.data.user };
}

async function configure(admin, values = {}) {
  const response = await admin('PUT', '/api/admin/loyalty/config', {
    enabled: true,
    earnSpendKes: 100,
    earnPoints: 2,
    purchaseBonusPoints: 5,
    registrationPoints: 10,
    firstPurchasePoints: 7,
    referrerPoints: 20,
    referredPoints: 15,
    referralQualification: 'first_purchase',
    purchaseQualification: 'payment',
    referralMinOrderKes: 0,
    referralMaxPerCustomer: 0,
    referralValidDays: 0,
    pointsExpireDays: 0,
    maxRedemptionsPerUser: 0,
    deliveryFeeKes: 0,
    ...values,
  });
  assert.equal(response.status, 200);
}

async function placePaidOrder({ customerApi, admin, variantId, qty = 1, requestKey }) {
  const placed = await customerApi('POST', '/api/orders', {
    lines: [{ variantId, qty }],
    delivery: 'Pickup',
    requestKey,
  });
  assert.equal(placed.status, 201);
  const order = await db.prepare('SELECT total_kes FROM orders WHERE id=?').get(placed.data.orderId);
  const paid = await admin('POST', `/api/admin/orders/${placed.data.orderId}/confirm`, {
    reference: `LOYALTY-${requestKey}`,
    amount: order.total_kes,
  });
  assert.equal(paid.status, 200);
  return placed.data.orderId;
}

test('points are disabled by default and enabling the program does not award historical purchases', async () => {
  const admin = client();
  assert.equal((await admin('POST', '/api/auth/login', {
    email: process.env.ADMIN_EMAIL,
    password: process.env.ADMIN_PASSWORD,
  })).status, 200);
  const shopper = await customer();
  const product = (await shopper.api('GET', '/api/products')).data.products[0];
  const oldOrder = await placePaidOrder({
    customerApi: shopper.api, admin, variantId: product.variants[0].id, requestKey: 'before-enable',
  });
  assert.equal((await shopper.api('GET', '/api/loyalty')).data.wallet.balance, 0);

  await configure(admin);
  assert.equal((await shopper.api('GET', '/api/loyalty')).data.wallet.balance, 0);
  assert.equal((await db.prepare('SELECT COUNT(*) AS n FROM loyalty_ledger WHERE order_id=?').get(oldOrder)).n, 0);

  await placePaidOrder({
    customerApi: shopper.api, admin, variantId: product.variants[0].id, requestKey: 'after-enable',
  });
  const wallet = (await shopper.api('GET', '/api/loyalty')).data.wallet;
  assert.equal(wallet.balance, 17);
  assert.equal(wallet.pending, 0);
});

test('referral points wait for delivery, rewards redeem idempotently, vouchers discount checkout, and refunds reverse points', async () => {
  const admin = client();
  await admin('POST', '/api/auth/login', { email: process.env.ADMIN_EMAIL, password: process.env.ADMIN_PASSWORD });
  await configure(admin, { purchaseQualification: 'delivery', deliveryFeeKes: 100 });
  const referrer = await customer();
  const referred = await customer(referrer.user.referralCode);
  const product = (await referred.api('GET', '/api/products')).data.products[0];

  const rewardResponse = await admin('POST', '/api/admin/loyalty/rewards', {
    name: 'KES 30 off',
    description: 'Thirty shillings off a checkout',
    rewardType: 'fixed_discount',
    pointsCost: 20,
    discountValue: 30,
    inventoryLimit: 0,
    validDays: 30,
  });
  assert.equal(rewardResponse.status, 201);
  const freeProductResponse = await admin('POST', '/api/admin/loyalty/rewards', {
    name: 'Free bottle',
    rewardType: 'free_product',
    pointsCost: 25,
    discountValue: 0,
    productId: product.id,
    inventoryLimit: 0,
    validDays: 30,
  });
  assert.equal(freeProductResponse.status, 201);

  const placed = await referred.api('POST', '/api/orders', {
    lines: [{ variantId: product.variants[0].id, qty: 1 }],
    delivery: 'Pickup',
    requestKey: 'delivery-qualified',
  });
  assert.equal(placed.status, 201);
  const firstOrder = placed.data.orderId;
  const firstOrderRow = await db.prepare('SELECT total_kes FROM orders WHERE id=?').get(firstOrder);
  assert.equal(firstOrderRow.total_kes, product.variants[0].priceKes + 100);
  assert.equal((await admin('POST', `/api/admin/orders/${firstOrder}/confirm`, {
    reference: 'LOYALTY-DELIVERY-1',
    amount: firstOrderRow.total_kes,
  })).status, 200);

  let referredWallet = (await referred.api('GET', '/api/loyalty')).data.wallet;
  let referrerWallet = (await referrer.api('GET', '/api/loyalty')).data.wallet;
  assert.equal(referredWallet.balance, 10);
  assert.equal(referredWallet.pending, 39);
  assert.equal(referrerWallet.balance, 10);
  assert.equal(referrerWallet.pending, 20);

  for (const status of ['packed', 'dispatched', 'delivered']) {
    assert.equal((await admin('PATCH', `/api/admin/orders/${firstOrder}`, { status })).status, 200);
  }
  referredWallet = (await referred.api('GET', '/api/loyalty')).data.wallet;
  referrerWallet = (await referrer.api('GET', '/api/loyalty')).data.wallet;
  assert.equal(referredWallet.balance, 49);
  assert.equal(referredWallet.pending, 0);
  assert.equal(referrerWallet.balance, 30);
  assert.equal(referrerWallet.referrals[0].status, 'rewarded');

  const redeem = {
    rewardId: 1,
    requestKey: 'redeem-fixed-1',
  };
  const firstRedemption = await referred.api('POST', '/api/loyalty/redeem', redeem);
  const repeatedRedemption = await referred.api('POST', '/api/loyalty/redeem', redeem);
  assert.equal(firstRedemption.status, 201);
  assert.equal(repeatedRedemption.data.voucher.id, firstRedemption.data.voucher.id);
  assert.equal((await referred.api('GET', '/api/loyalty')).data.wallet.balance, 29);

  const voucherOrder = await referred.api('POST', '/api/orders', {
    lines: [{ variantId: product.variants[0].id, qty: 1 }],
    delivery: 'Pickup',
    requestKey: 'voucher-checkout',
    voucherId: firstRedemption.data.voucher.id,
  });
  assert.equal(voucherOrder.status, 201);
  const checkoutRow = await db.prepare('SELECT total_kes,delivery_kes,discount_kes FROM orders WHERE id=?').get(voucherOrder.data.orderId);
  assert.equal(checkoutRow.delivery_kes, 100);
  assert.equal(checkoutRow.discount_kes, 30);
  assert.equal(checkoutRow.total_kes, product.variants[0].priceKes + 70);
  assert.equal((await db.prepare('SELECT status FROM loyalty_vouchers WHERE id=?').get(firstRedemption.data.voucher.id)).status, 'redeemed');

  const freeProductRedemption = await referred.api('POST', '/api/loyalty/redeem', {
    rewardId: 2,
    variantId: product.variants[0].id,
    requestKey: 'redeem-free-product',
  });
  assert.equal(freeProductRedemption.status, 201);
  const stockBeforeFreeOrder = (await db.prepare('SELECT stock FROM variants WHERE id=?').get(product.variants[0].id)).stock;
  const freeProductOrder = await referred.api('POST', '/api/orders', {
    lines: [{ variantId: product.variants[0].id, qty: 1 }],
    delivery: 'Pickup',
    requestKey: 'free-product-checkout',
    voucherId: freeProductRedemption.data.voucher.id,
  });
  assert.equal(freeProductOrder.status, 201);
  assert.equal((await db.prepare('SELECT COUNT(*) AS n FROM order_items WHERE order_id=? AND is_free=1').get(freeProductOrder.data.orderId)).n, 1);
  assert.equal((await db.prepare('SELECT stock FROM variants WHERE id=?').get(product.variants[0].id)).stock, stockBeforeFreeOrder - 2);
  assert.equal((await admin('PATCH', `/api/admin/orders/${freeProductOrder.data.orderId}`, { status: 'cancelled' })).status, 200);
  assert.equal((await db.prepare('SELECT status FROM loyalty_vouchers WHERE id=?').get(freeProductRedemption.data.voucher.id)).status, 'issued');
  assert.equal((await db.prepare('SELECT stock FROM variants WHERE id=?').get(product.variants[0].id)).stock, stockBeforeFreeOrder);

  assert.equal((await admin('POST', `/api/admin/orders/${firstOrder}/refund`, { reason: 'Order returned' })).status, 200);
  referredWallet = (await referred.api('GET', '/api/loyalty')).data.wallet;
  referrerWallet = (await referrer.api('GET', '/api/loyalty')).data.wallet;
  assert.equal(referredWallet.balance, 0);
  assert.equal(referrerWallet.balance, 10);
  const denied = await referred.api('POST', '/api/loyalty/redeem', {
    rewardId: 1, requestKey: 'redeem-after-refund',
  });
  assert.equal(denied.status, 409);
  assert.equal(denied.data.error, 'insufficient_points');
});

test('loyalty admin endpoints are restricted, manual adjustments are audited, and suspensions preserve balances', async () => {
  const admin = client();
  await admin('POST', '/api/auth/login', { email: process.env.ADMIN_EMAIL, password: process.env.ADMIN_PASSWORD });
  await admin('PUT', '/api/admin/loyalty/config', { enabled: false });
  const shopper = await customer();
  assert.equal((await shopper.api('GET', '/api/admin/loyalty')).status, 403);
  await configure(admin);
  assert.equal((await admin('POST', '/api/admin/loyalty/adjustments', {
    userId: shopper.user.id, points: 50, reason: 'Support correction',
  })).status, 200);
  assert.equal((await admin('PATCH', `/api/admin/customers/${shopper.user.id}/loyalty`, {
    suspended: true,
  })).status, 200);
  const wallet = (await shopper.api('GET', '/api/loyalty')).data.wallet;
  assert.equal(wallet.balance, 50);
  assert.equal(wallet.suspended, true);
  const redemption = await shopper.api('POST', '/api/loyalty/redeem', {
    rewardId: 9999, requestKey: 'suspended-redeem',
  });
  assert.equal(redemption.status, 409);
  assert.equal(redemption.data.error, 'forbidden');
});

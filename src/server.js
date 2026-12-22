const express = require('./http');
const path = require('node:path');
const db0 = require('./supabase-db');
const auth = require('./supabase-auth');
const shop = require('./supabase-shop');
const storage = require('./supabase-storage');
const { sendReferralInvite } = require('./mailer');

const RULE_ERRORS = new Set([
  'email_not_confirmed', 'over_email_send_rate_limit', 'account_profile_conflict', 'account_profile_missing',
  'bad_credentials', 'duplicate_payment', 'empty_cart', 'forbidden', 'invalid_input',
  'invalid_quantity', 'invalid_referral', 'invalid_transition', 'invalid_variant',
  'email_taken', 'invalid_image', 'not_enough_purchases', 'out_of_stock',
  'referral_locked', 'reward_limit', 'rewards_paused', 'not_found',
  'variant_last', 'variant_pending_order',
  'insufficient_points', 'loyalty_paused', 'redemption_limit', 'reward_sold_out',
  'voucher_invalid', 'refund_not_allowed',
  'variant_reward_voucher',
]);

class RuleError extends Error {
  constructor(code) {
    super(code);
    this.code = code;
  }
}

function ruleError(error) {
  const message = String(error?.message || '');
  const code = [...RULE_ERRORS].find(item => message.includes(item));
  if (code) return new RuleError(code);
  if (error?.code === '23505' && error?.details?.includes('email')) return new RuleError('email_taken');
  return error;
}

async function createApp() {
  const demo = (process.env.SOKOGO_DEMO_PAYMENTS || process.env.CHARM_DEMO_PAYMENTS) === '1' && process.env.NODE_ENV !== 'production';
  const db = db0.open();
  await db0.initialize(db);

  if (!demo) {
    const paidDemo = await db.from('orders').select('id').eq('payment_status', 'paid').like('payment_ref', 'DEMO-%').limit(1);
    if (paidDemo.error) throw new Error(`Unable to validate production payment data: ${paidDemo.error.message}`);
    if (paidDemo.data.length) throw new Error('Demo orders found in Supabase. Reconcile them before enabling live payments.');
  }

  const app = express();
  const { publicSiteUrl } = require('./site-url');
  app.use(express.json({ limit: '100kb' }));
  app.use(express.static(path.join(__dirname, '..', 'public')));

  const cookieOpts = { httpOnly: true, sameSite: 'lax', secure: process.env.NODE_ENV === 'production', path: '/' };
  const cookieOf = (req, name) => (req.headers.cookie || '').split(';').map(value => value.trim())
    .find(value => value.startsWith(`${name}=`))?.slice(name.length + 1);
  const tokenOf = req => /^Bearer [^ ]+$/.test(req.headers.authorization || '') ? req.headers.authorization.slice(7) : cookieOf(req, 'sid');
  const refreshTokenOf = req => cookieOf(req, 'srefresh');
  const setSessionCookies = (res, session) => {
    const expiresIn = Math.max(1, Number(session.expires_in) || 3600);
    res.cookie('sid', session.access_token, { ...cookieOpts, maxAge: expiresIn * 1000 });
    res.cookie('srefresh', session.refresh_token, { ...cookieOpts, maxAge: auth.SESSION_DAYS * 864e5 });
  };
  const clearSessionCookies = res => {
    res.clearCookie('sid', cookieOpts);
    res.clearCookie('srefresh', cookieOpts);
  };
  const langOf = req => shop.LANGS.includes(req.query.lang) ? req.query.lang : 'en';
  // A customer becomes a pickup-point operator as soon as an approved, active
  // station assignment exists. This keeps older approvals compatible even if
  // they were created before the operator-role migration was applied.
  const syncPickupOperatorRole = async user => {
    if (!user || user.role !== 'customer') return user;
    try {
      const assignment = await db.from('pickup_point_operators').select('pickup_point_id').eq('user_id', user.id).eq('active', true).limit(1);
      if (assignment.error || !assignment.data?.length) return user;
      const updated = await db.from('users').update({ role: 'pickup_point' }).eq('id', user.id).select('*').single();
      return updated.error ? user : updated.data;
    } catch {
      return user;
    }
  };
  const currentUser = async (req, res) => {
    const result = await auth.userFromToken(db, tokenOf(req), refreshTokenOf(req));
    if (result.session) setSessionCookies(res, result.session);
    if (!result.user && (tokenOf(req) || refreshTokenOf(req))) clearSessionCookies(res);
    return syncPickupOperatorRole(result.user);
  };
  const requireUser = async (req, res, next) => {
    req.user = await currentUser(req, res);
    return req.user ? next() : res.status(401).json({ error: 'not_signed_in' });
  };
  const requireAdmin = async (req, res, next) => {
    req.user = await currentUser(req, res);
    return req.user?.role === 'admin' ? next() : res.status(403).json({ error: 'forbidden' });
  };
  const handle = fn => async (req, res) => {
    try {
      await fn(req, res);
    } catch (originalError) {
      const error = ruleError(originalError);
      if (error instanceof RuleError || error.code === 'invalid_input') {
        const status = error.code === 'bad_credentials' ? 401 : error.code === 'invalid_input' ? 400 : 409;
        return res.status(status).json({ error: error.code || error.message });
      }
      if (error.code === 'image_storage_unavailable' || error.code === 'image_upload_failed') {
        console.error('Product image storage request failed:', error.cause || error);
        const status = error.code === 'image_storage_unavailable' ? 503 : 502;
        return res.status(status).json({ error: error.code });
      }
      console.error(error);
      res.status(500).json({ error: 'server_error' });
    }
  };
  const audit = async (adminId, action, details) => {
    const { error } = await db.from('admin_audit').insert({
      admin_id: adminId,
      action,
      details: JSON.stringify(details),
    });
    if (error) throw new Error(`Unable to write admin audit event: ${error.message}`);
  };
  const publicUser = user => ({
    id: user.id,
    name: user.name,
    email: user.email,
    phone: user.phone,
    role: user.role,
    lang: user.lang,
    referralCode: user.referral_code,
    referredBy: user.referred_by,
  });
  const checkDb = result => db0.throwIfError(result);
  const validDate = value => value == null || (typeof value === 'string' && Number.isFinite(Date.parse(value)));
  const validCategory = value => value == null || (typeof value === 'string' && value.trim().length > 0 && value.trim().length <= 100);
  const validFulfillmentField = (value, max = 160) => typeof value === 'string' && value.trim().length > 0 && value.length <= max;

  async function authorizedPickupLocations() {
    const [locations, assignments, classifications] = await Promise.all([
      db.from('business_locations').select('id,name,address').eq('active', true).order('name'),
      db.from('business_location_classifications').select('location_id,classification_id'),
      db.from('location_classifications').select('id,name'),
    ]);
    const rows = checkDb(locations);
    const links = checkDb(assignments);
    const classes = new Map(checkDb(classifications).map(row => [row.id, String(row.name || '').toLowerCase()]));
    const allowed = new Set(['pickup station', 'distributor', 'company outlet']);
    const authorizedIds = new Set(links.filter(link => allowed.has(classes.get(link.classification_id))).map(link => link.location_id));
    return rows.filter(row => authorizedIds.has(row.id)).map(row => ({ id: row.id, name: row.name, address: row.address || '' }));
  }

  app.post('/api/auth/register', handle(async (req, res) => {
    const { name, email, password, phone, lang, ref } = req.body || {};
    if (typeof name !== 'string' || !name.trim() || name.length > 100 ||
        typeof email !== 'string' || email.length > 254 || !/^\S+@\S+\.\S+$/.test(email.trim()) ||
        typeof password !== 'string' || password.length < 8 || password.length > 128 ||
        (phone && (typeof phone !== 'string' || phone.length > 40))) {
      return res.status(400).json({ error: 'invalid_input' });
    }
    const code = await db0.newReferralCode(db, name);
    const result = await auth.registerCustomer(db, {
      name: name.trim(),
      email: email.toLowerCase().trim(),
      password,
      phone: phone || null,
      lang: shop.LANGS.includes(lang) ? lang : 'en',
      referralCode: code,
      referredByCode: ref ? String(ref).trim().toUpperCase() : null,
      // Supabase uses this URL for the verification link. Resolve it from the
      // deployed request host so stale local development settings cannot leak
      // into production emails.
      emailRedirectTo: `${publicSiteUrl(req)}/`,
    });
    if (result.session) setSessionCookies(res, result.session);
    res.status(201).json({ user: result.verificationRequired ? null : publicUser(result.user), verificationRequired: !!result.verificationRequired, referredByApplied: !!result.user.referred_by });
  }));

  app.post('/api/auth/resend-verification', handle(async (req, res) => {
    const email = req.body?.email;
    if (typeof email !== 'string' || email.length > 254 || !/^\S+@\S+\.\S+$/.test(email.trim())) throw new RuleError('invalid_input');
    const { error } = await db0.openAuth().auth.resend({
      type: 'signup',
      email: email.trim().toLowerCase(),
      options: { emailRedirectTo: `${publicSiteUrl(req)}/` },
    });
    if (error) { const failure = new Error(error.message); failure.code = error.code; throw failure; }
    res.json({ ok: true });
  }));

  app.post('/api/auth/login', handle(async (req, res) => {
    const { email = '', password = '' } = req.body || {};
    if (typeof email !== 'string' || typeof password !== 'string' || email.length > 254 ||
        !/^\S+@\S+\.\S+$/.test(email.trim()) || password.length > 128) {
      throw new RuleError('invalid_input');
    }
    const result = await auth.signIn(db, email.toLowerCase().trim(), password);
    result.user = await syncPickupOperatorRole(result.user);
    setSessionCookies(res, result.session);
    res.json({ user: publicUser(result.user) });
  }));

  app.post('/api/auth/logout', handle(async (req, res) => {
    await auth.destroySession(db, tokenOf(req), refreshTokenOf(req));
    clearSessionCookies(res);
    res.json({ ok: true });
  }));

  app.get('/api/me', handle(async (req, res) => {
    const user = await currentUser(req, res);
    res.json({ user: user ? publicUser(user) : null });
  }));

  app.patch('/api/me', requireUser, handle(async (req, res) => {
    const { name, phone, lang } = req.body || {};
    if ((name !== undefined && (typeof name !== 'string' || !name.trim() || name.length > 100)) ||
        (phone !== undefined && (typeof phone !== 'string' || phone.length > 40))) {
      throw new RuleError('invalid_input');
    }
    const result = await db.from('users').update({
      ...(name !== undefined ? { name: name.trim() } : {}),
      ...(phone !== undefined ? { phone } : {}),
      ...(shop.LANGS.includes(lang) ? { lang } : {}),
    }).eq('id', req.user.id).select('*').single();
    res.json({ user: publicUser(checkDb(result)) });
  }));

  app.get('/api/products', handle(async (req, res) => {
    const [products, settings, loyaltyConfig] = await Promise.all([
      shop.listProducts(db, langOf(req)),
      db0.getSettings(db),
      db.from('loyalty_configuration').select('delivery_fee_kes').eq('singleton', true).single(),
    ]);
    const popularity = checkDb(await db.from('product_purchase_popularity').select('*'));
    products.forEach(p => { p.purchaseCount = popularity.find(r => r.product_id === p.id)?.purchase_count || 0; });
    const deliveryConfig = checkDb(loyaltyConfig);
    res.json({ products, settings: { ...settings, deliveryFeeKes: deliveryConfig.delivery_fee_kes }, demo });
  }));

  app.get('/api/pickup-locations', handle(async (_req, res) => {
    const points = await db.from('pickup_points').select('id,station_reference,station_name,physical_address,county,town,neighbourhood,building_unit,contact_phone,alternative_phone,contact_email,latitude,longitude,operating_days,opening_time,closing_time,status,accepting_orders').eq('status', 'active').eq('accepting_orders', true).order('station_name');
    if (!points.error) {
      return res.json({ locations: (points.data || []).map(point => ({ id: point.id, stationReference: point.station_reference, name: point.station_name, address: [point.physical_address, point.town, point.county].filter(Boolean).join(', '), county: point.county || '', town: point.town || '', phone: point.contact_phone || '', alternativePhone: point.alternative_phone || '', email: point.contact_email || '', latitude: point.latitude, longitude: point.longitude, operatingDays: point.operating_days || '', openingTime: point.opening_time || '', closingTime: point.closing_time || '' })) });
    }
    res.json({ locations: await authorizedPickupLocations() });
  }));

  async function operatorStations(userId) {
    const assignments = checkDb(await db.from('pickup_point_operators').select('pickup_point_id').eq('user_id', userId).eq('active', true));
    const ids = assignments.map(row => row.pickup_point_id);
    if (!ids.length) return [];
    return checkDb(await db.from('pickup_points').select('*').in('id', ids));
  }
  app.get('/api/pickup-point/dashboard', requireUser, handle(async (req, res) => {
    const stations = await operatorStations(req.user.id);
    if (!stations.length) throw new RuleError('forbidden');
    const stationIds = stations.map(station => station.id);
    // The first operator request on/after Monday closes completed weekly periods.
    // The function is safe to call repeatedly and is also exposed to admin settlement.
    await db.rpc('settle_due_pickup_commissions', { p_settled_by: null });
    const [inventory, deliveries, requests] = await Promise.all([
      db.from('pickup_point_inventory_balances').select('*').in('pickup_point_id', stationIds),
      db.from('pickup_deliveries').select('*').in('station_id', stationIds).order('created_at', { ascending: false }).limit(100),
      db.from('pickup_point_stock_requests').select('*').in('station_id', stationIds).order('created_at', { ascending: false }).limit(100),
    ]);
    const deliveryRows = checkDb(deliveries);
    const deliveryIds = deliveryRows.map(row => Number(row.id)).filter(Number.isInteger);
    const deliveryLinesResult = deliveryIds.length
      ? await db.from('pickup_delivery_lines').select('*').in('delivery_id', deliveryIds)
      : { data: [], error: null };
    const orderIds = [...new Set(deliveryRows.map(row => Number(row.order_id)).filter(Number.isInteger))];
    const ordersResult = orderIds.length
      ? await db.from('orders').select('id,user_id,total_kes,status,payment_status,created_at,delivery,pickup_location_name,pickup_location_address').in('id', orderIds)
      : { data: [], error: null };
    const orders = checkDb(ordersResult);
    const customerIds = [...new Set(orders.map(order => Number(order.user_id)).filter(Number.isInteger))];
    const customersResult = customerIds.length
      ? await db.from('users').select('id,name,phone').in('id', customerIds)
      : { data: [], error: null };
    const [commissionEntries, commissionSettlements] = await Promise.all([
      db.from('pickup_point_commission_entries').select('*').in('pickup_point_id', stationIds).order('created_at', { ascending: false }).limit(1000),
      db.from('pickup_point_commission_settlements').select('*').in('pickup_point_id', stationIds).order('period_start', { ascending: false }).limit(52),
    ]);
    res.json({ stations, inventory: checkDb(inventory), deliveries: deliveryRows, deliveryLines: checkDb(deliveryLinesResult), requests: checkDb(requests), orders, customers: checkDb(customersResult), commissionEntries: checkDb(commissionEntries), commissionSettlements: checkDb(commissionSettlements) });
  }));
  app.get('/api/pickup-point/application', requireUser, handle(async (req, res) => {
    const [application, agreement] = await Promise.all([
      db.from('pickup_point_applications').select('*').eq('applicant_user_id', req.user.id).order('id', { ascending: false }).limit(1).maybeSingle(),
      db.from('pickup_point_agreements').select('id,title,version,content,effective_date').eq('status', 'published').order('effective_date', { ascending: false }).limit(1).maybeSingle(),
    ]);
    res.json({ application: checkDb(application), activeAgreement: checkDb(agreement) });
  }));
  app.put('/api/pickup-point/application', requireUser, handle(async (req, res) => {
    const body = req.body || {}, submit = body.submit === true;
    const text = (key, max) => typeof body[key] === 'string' && body[key].trim().length <= max ? body[key].trim() : '';
    const applicantType = body.applicantType === 'business' ? 'business' : 'individual';
    const isBusinessApplicant = applicantType === 'business';
    const latitude = body.latitude === '' || body.latitude == null ? null : Number(body.latitude);
    const longitude = body.longitude === '' || body.longitude == null ? null : Number(body.longitude);
    const accuracy = body.locationAccuracy === '' || body.locationAccuracy == null ? null : Number(body.locationAccuracy);
    const consents = body.consents && typeof body.consents === 'object' ? body.consents : {};
    const requiredConsents = ['responsibility','handling','accountability','verification','evidence','discrepancies','replenishment','privacy','suspension','policies'];
    if ((latitude != null && (!Number.isFinite(latitude) || latitude < -90 || latitude > 90)) || (longitude != null && (!Number.isFinite(longitude) || longitude < -180 || longitude > 180)) || (accuracy != null && (!Number.isFinite(accuracy) || accuracy < 0))) throw new RuleError('invalid_input');
    const [existingResult, agreementResult] = await Promise.all([
      db.from('pickup_point_applications').select('*').eq('applicant_user_id', req.user.id).order('id', { ascending: false }).limit(1).maybeSingle(),
      db.from('pickup_point_agreements').select('id').eq('status', 'published').order('effective_date', { ascending: false }).limit(1).maybeSingle(),
    ]);
    const existing = checkDb(existingResult), agreement = checkDb(agreementResult);
    if (existing?.status === 'approved') throw new RuleError('invalid_transition');
    const reapplying = submit && existing && ['rejected','information_required','withdrawn'].includes(existing.status);
    if (submit && (!agreement || !requiredConsents.every(key => consents[key] === true) || !text('applicantName', 150) || !text('applicantPhone', 40) || !text('applicantIdentifier', 80) || !text('proposedStationName', 150) || !text('physicalAddress', 500) || !text('county', 100) || !text('town', 100) || latitude == null || longitude == null)) throw new RuleError('invalid_input');
    const row = {
      applicant_user_id: req.user.id, applicant_type: applicantType, applicant_name: text('applicantName', 150), applicant_phone: text('applicantPhone', 40), applicant_alt_phone: text('applicantAltPhone', 40), applicant_identifier: text('applicantIdentifier', 80), applicant_email: req.user.email || '',
      business_name: isBusinessApplicant ? text('businessName', 180) : '', business_registration_number: isBusinessApplicant ? text('businessRegistrationNumber', 100) : '', business_contact_name: isBusinessApplicant ? text('businessContactName', 150) : '', business_phone: isBusinessApplicant ? text('businessPhone', 40) : '', proposed_station_name: text('proposedStationName', 150), station_description: text('stationDescription', 2000), physical_address: text('physicalAddress', 500), county: text('county', 100), town: text('town', 100), neighbourhood: text('neighbourhood', 150), building_unit: text('buildingUnit', 100), operating_days: text('operatingDays', 200), opening_time: text('openingTime', 20), closing_time: text('closingTime', 20), alternative_contact: text('alternativeContact', 150), station_phone: text('stationPhone', 40), station_email: text('stationEmail', 254), latitude, longitude, location_accuracy: accuracy, gps_captured_at: latitude == null ? null : new Date().toISOString(), operational_information: { ...(body.operationalInformation && typeof body.operationalInformation === 'object' ? body.operationalInformation : {}), consents }, status: submit ? 'submitted' : 'draft', submitted_at: submit ? new Date().toISOString() : existing?.submitted_at || null, updated_at: new Date().toISOString(), applicant_message: reapplying ? '' : existing?.applicant_message || '', reviewer_id: reapplying ? null : existing?.reviewer_id || null, reviewer_notes: reapplying ? '' : existing?.reviewer_notes || '', rejection_reason: reapplying ? '' : existing?.rejection_reason || '', reviewed_at: reapplying ? null : existing?.reviewed_at || null,
    };
    const saved = existing ? checkDb(await db.from('pickup_point_applications').update(row).eq('id', existing.id).select('*').single()) : checkDb(await db.from('pickup_point_applications').insert(row).select('*').single());
    if (submit && agreement) checkDb(await db.from('pickup_point_agreement_acceptances').upsert({ application_id: saved.id, agreement_id: agreement.id, applicant_user_id: req.user.id, accepted: true, accepted_at: new Date().toISOString() }, { onConflict: 'application_id,agreement_id' }));
    res.json({ application: saved });
  }));
  app.post('/api/pickup-point/stock-requests', requireUser, handle(async (req, res) => {
    const body = req.body || {}, stationId = Number(body.stationId), variantId = Number(body.variantId), quantity = Number(body.quantity);
    if (!Number.isInteger(stationId) || !Number.isInteger(variantId) || !Number.isInteger(quantity) || quantity < 1 || quantity > 100000 || typeof body.reason !== 'string' || body.reason.length > 1000) throw new RuleError('invalid_input');
    const stations = await operatorStations(req.user.id);
    if (!stations.some(station => station.id === stationId)) throw new RuleError('forbidden');
    const variant = checkDb(await db.from('variants').select('product_id').eq('id', variantId).maybeSingle());
    if (!variant) throw new RuleError('invalid_variant');
    const row = checkDb(await db.from('pickup_point_stock_requests').insert({ station_id: stationId, requested_by: req.user.id, product_id: variant.product_id, variant_id: variantId, requested_quantity: quantity, reason: body.reason.trim(), status: 'pending' }).select('id').single());
    res.status(201).json({ id: row.id });
  }));
  app.get('/api/admin/pickup-points', requireAdmin, handle(async (_req, res) => {
    const [stations, operators, applications] = await Promise.all([
      db.from('pickup_points').select('*').order('id', { ascending: false }),
      db.from('pickup_point_operators').select('*').eq('active', true),
      db.from('pickup_point_applications').select('*').order('id', { ascending: false }),
    ]);
    res.json({ stations: checkDb(stations), operators: checkDb(operators), applications: checkDb(applications) });
  }));
  app.delete('/api/admin/pickup-points/:id', requireAdmin, handle(async (req, res) => {
    const pickupPointId = Number(req.params.id);
    if (!Number.isInteger(pickupPointId) || pickupPointId < 1) throw new RuleError('invalid_input');
    const point = checkDb(await db.from('pickup_points').select('id,application_id,station_name,status').eq('id', pickupPointId).maybeSingle());
    if (!point) throw new RuleError('not_found');
    if (point.status === 'inactive') return res.json({ deleted: true, archived: true, alreadyInactive: true });

    // Keep orders, delivery records, commissions and audit history intact. A
    // deleted pickup point is therefore retired from customer selection and
    // operator access rather than physically removed from the database.
    checkDb(await db.from('pickup_points').update({ status: 'inactive', accepting_orders: false, updated_at: new Date().toISOString() }).eq('id', pickupPointId));
    const operators = checkDb(await db.from('pickup_point_operators').select('user_id').eq('pickup_point_id', pickupPointId).eq('active', true));
    checkDb(await db.from('pickup_point_operators').update({ active: false }).eq('pickup_point_id', pickupPointId));
    if (point.application_id) checkDb(await db.from('pickup_point_applications').update({ status: 'withdrawn', updated_at: new Date().toISOString() }).eq('id', point.application_id).eq('status', 'approved'));
    for (const operator of operators) {
      const remaining = checkDb(await db.from('pickup_point_operators').select('pickup_point_id').eq('user_id', operator.user_id).eq('active', true));
      if (!remaining.length) checkDb(await db.from('users').update({ role: 'customer' }).eq('id', operator.user_id).eq('role', 'pickup_point'));
    }
    await audit(req.user.id, 'pickup_point_deleted', { pickupPointId, stationName: point.station_name, mode: 'archived' });
    res.json({ deleted: true, archived: true, pickupPointId });
  }));
  app.get('/api/admin/pickup-commissions', requireAdmin, handle(async (_req, res) => {
    await db.rpc('settle_due_pickup_commissions', { p_settled_by: null });
    const [stations, products, globalRules, rules, entries, settlements, deliveries] = await Promise.all([
      db.from('pickup_points').select('id,station_name,station_reference,status').order('station_name'),
      db.from('products').select('id,name_en,name_sw,name_zh').eq('active', 1).order('id'),
      db.from('pickup_point_global_commission_rules').select('*').order('product_id'),
      db.from('pickup_point_commission_rules').select('*').order('pickup_point_id').order('product_id'),
      db.from('pickup_point_commission_entries').select('pickup_point_id,product_id,commission_amount_kes,sales_amount_kes,status,period_start,created_at').order('period_start', { ascending: false }).limit(10000),
      db.from('pickup_point_commission_settlements').select('*').order('period_start', { ascending: false }).limit(500),
      db.from('pickup_deliveries').select('station_id,status,created_at,updated_at,received_at').order('created_at', { ascending: true }).limit(10000),
    ]);
    res.json({
      stations: checkDb(stations), products: checkDb(products), globalRules: checkDb(globalRules), rules: checkDb(rules),
      entries: checkDb(entries), settlements: checkDb(settlements), deliveries: checkDb(deliveries),
    });
  }));
  app.put('/api/admin/pickup-commissions/global-rule', requireAdmin, handle(async (req, res) => {
    const body = req.body || {};
    const productId = Number(body.productId);
    const rateType = body.rateType === 'fixed_per_unit' ? 'fixed_per_unit' : body.rateType === 'percentage' ? 'percentage' : '';
    const rateValue = Number(body.rateValue);
    if (!Number.isInteger(productId) || productId < 1 || body.rateValue === '' || !rateType || !Number.isFinite(rateValue) || rateValue < 0 || rateValue > (rateType === 'percentage' ? 100 : 100000) || (body.active !== undefined && typeof body.active !== 'boolean')) throw new RuleError('invalid_input');
    if (!checkDb(await db.from('products').select('id').eq('id', productId).maybeSingle())) throw new RuleError('not_found');
    const payload = { product_id: productId, rate_type: rateType, rate_value: rateValue, active: body.active !== false, updated_by: req.user.id, updated_at: new Date().toISOString() };
    const existing = checkDb(await db.from('pickup_point_global_commission_rules').select('id').eq('product_id', productId).maybeSingle());
    const saved = existing
      ? checkDb(await db.from('pickup_point_global_commission_rules').update(payload).eq('id', existing.id).select('*').single())
      : checkDb(await db.from('pickup_point_global_commission_rules').insert({ ...payload, created_by: req.user.id }).select('*').single());
    await audit(req.user.id, 'pickup_global_commission_rule', { productId, rateType, rateValue, active: payload.active });
    res.json({ rule: saved });
  }));
  app.put('/api/admin/pickup-commissions/rules', requireAdmin, handle(async (req, res) => {
    const body = req.body || {};
    const pickupPointId = Number(body.pickupPointId), productId = Number(body.productId);
    const rateType = body.rateType === 'fixed_per_unit' ? 'fixed_per_unit' : body.rateType === 'percentage' ? 'percentage' : '';
    const rateValue = Number(body.rateValue);
    if (!Number.isInteger(pickupPointId) || pickupPointId < 1 || !Number.isInteger(productId) || productId < 1 ||
        !rateType || !Number.isFinite(rateValue) || rateValue < 0 || rateValue > (rateType === 'percentage' ? 100 : 100000) ||
        (body.active !== undefined && typeof body.active !== 'boolean')) throw new RuleError('invalid_input');
    const [station, product] = await Promise.all([
      db.from('pickup_points').select('id').eq('id', pickupPointId).maybeSingle(),
      db.from('products').select('id').eq('id', productId).maybeSingle(),
    ]);
    if (!checkDb(station) || !checkDb(product)) throw new RuleError('not_found');
    const payload = { pickup_point_id: pickupPointId, product_id: productId, rate_type: rateType, rate_value: rateValue, active: body.active !== false, updated_by: req.user.id, updated_at: new Date().toISOString() };
    const existing = checkDb(await db.from('pickup_point_commission_rules').select('id').eq('pickup_point_id', pickupPointId).eq('product_id', productId).maybeSingle());
    const saved = existing
      ? checkDb(await db.from('pickup_point_commission_rules').update(payload).eq('id', existing.id).select('*').single())
      : checkDb(await db.from('pickup_point_commission_rules').insert({ ...payload, created_by: req.user.id }).select('*').single());
    await audit(req.user.id, 'pickup_commission_rule', { pickupPointId, productId, rateType, rateValue, active: payload.active });
    res.json({ rule: saved });
  }));
  app.post('/api/admin/pickup-commissions/settle', requireAdmin, handle(async (req, res) => {
    const result = await db.rpc('settle_due_pickup_commissions', { p_settled_by: req.user.id });
    res.json({ settlements: checkDb(result) });
  }));
  app.post('/api/admin/pickup-commissions/settle/:pickupPointId', requireAdmin, handle(async (req, res) => {
    const pickupPointId = Number(req.params.pickupPointId);
    if (!Number.isInteger(pickupPointId) || pickupPointId < 1) throw new RuleError('invalid_input');
    if (!checkDb(await db.from('pickup_points').select('id').eq('id', pickupPointId).maybeSingle())) throw new RuleError('not_found');
    const result = await db.rpc('settle_pickup_point_commissions', { p_pickup_point_id: pickupPointId, p_settled_by: req.user.id });
    res.json({ settlements: checkDb(result) });
  }));
  app.post('/api/admin/pickup-point-applications/:id/approve', requireAdmin, handle(async (req, res) => {
    const stationId = checkDb(await db.rpc('admin_approve_pickup_point_application', { p_admin_id: req.user.id, p_application_id: Number(req.params.id) }));
    res.status(201).json({ stationId });
  }));
  app.patch('/api/admin/pickup-point-applications/:id', requireAdmin, handle(async (req, res) => {
    const status = req.body?.status;
    if (!['under_review','information_required','rejected'].includes(status) || typeof req.body?.message !== 'string' || req.body.message.length > 2000) throw new RuleError('invalid_input');
    checkDb(await db.from('pickup_point_applications').update({ status, reviewer_id: req.user.id, reviewer_notes: typeof req.body.notes === 'string' ? req.body.notes.slice(0, 4000) : '', applicant_message: req.body.message.trim(), rejection_reason: status === 'rejected' ? req.body.message.trim() : '', reviewed_at: new Date().toISOString(), updated_at: new Date().toISOString() }).eq('id', Number(req.params.id)));
    res.json({ ok: true });
  }));

  app.get('/api/products/:id/reviews', handle(async (req, res) => {
    req.user = await currentUser(req, res);
    const productId = Number(req.params.id);
    const reviewRows = checkDb(await db.from('product_reviews').select('id,user_id,rating,body,media,created_at').eq('product_id', productId).order('created_at', { ascending: false }).limit(50));
    const reviewerIds = [...new Set(reviewRows.map(review => review.user_id).filter(Boolean))];
    const reviewers = reviewerIds.length ? checkDb(await db.from('users').select('id,name').in('id', reviewerIds)) : [];
    const reviewerNames = new Map(reviewers.map(user => [user.id, user.name]));
    const reviews = reviewRows.map(review => ({ ...review, authorName: reviewerNames.get(review.user_id) || 'Sokogo customer', verified: true }));
    let eligible = [];
    if (req.user) {
      const orders = checkDb(await db.from('orders').select('id').eq('user_id', req.user.id).eq('status', 'delivered').in('payment_status', ['paid', 'free']));
      if (orders.length) {
        const items = checkDb(await db.from('order_items').select('order_id').eq('product_id', productId).in('order_id', orders.map(o => o.id)));
        const existing = checkDb(await db.from('product_reviews').select('order_id').eq('user_id', req.user.id).eq('product_id', productId));
        eligible = [...new Set(items.map(i => i.order_id))].filter(id => !existing.some(r => r.order_id === id));
      }
    }
    res.json({ reviews, eligible });
  }));
  app.post('/api/products/:id/reviews', requireUser, handle(async (req, res) => {
    const { orderId, rating, body, media = [] } = req.body || {};
    const productId = Number(req.params.id);
    if (!Number.isInteger(orderId) || !Number.isInteger(rating) || rating < 1 || rating > 5 || typeof body !== 'string' || !body.trim() || body.length > 2000 || !Array.isArray(media) || media.length > 3) throw new RuleError('invalid_input');
    const order = checkDb(await db.from('orders').select('id').eq('id', orderId).eq('user_id', req.user.id).eq('status', 'delivered').in('payment_status', ['paid', 'free']).maybeSingle());
    const item = checkDb(await db.from('order_items').select('id').eq('order_id', orderId).eq('product_id', productId).limit(1));
    if (!order || !item.length) throw new RuleError('forbidden');
    const existing = checkDb(await db.from('product_reviews').select('id').eq('order_id', orderId).eq('product_id', productId).eq('user_id', req.user.id));
    if (existing.length) throw new RuleError('invalid_input');
    const files = media.map(file => {
      const match = typeof file === 'string' && file.match(/^data:(image\/(?:jpeg|png|webp)|video\/mp4);base64,([A-Za-z0-9+/=]+)$/);
      if (!match) throw new RuleError('invalid_input');
      const bytes = Buffer.from(match[2], 'base64');
      if (!bytes.length || bytes.length > 4 * 1024 * 1024) throw new RuleError('invalid_input');
      const mime = match[1];
      const valid = mime === 'image/jpeg' ? bytes[0] === 255 && bytes[1] === 216 : mime === 'image/png' ? bytes.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10])) : mime === 'image/webp' ? bytes.toString('ascii',0,4) === 'RIFF' && bytes.toString('ascii',8,12) === 'WEBP' : bytes.toString('ascii',4,8) === 'ftyp';
      if (!valid) throw new RuleError('invalid_input');
      return { bytes, mime };
    });
    const uploaded = [];
    try {
      for (const file of files) {
        const filename = `${require('node:crypto').randomUUID()}.${file.mime.split('/')[1]}`;
        checkDb(await db.storage.from('review-media').upload(filename, file.bytes, { contentType: file.mime, cacheControl: '31536000' }));
        uploaded.push({ path: filename, type: file.mime, url: db.storage.from('review-media').getPublicUrl(filename).data.publicUrl });
      }
      checkDb(await db.from('product_reviews').insert({ user_id: req.user.id, order_id: orderId, product_id: productId, rating, body: body.trim(), media: uploaded.map(({type,url}) => ({type,url})) }));
    } catch (error) {
      if (uploaded.length) await db.storage.from('review-media').remove(uploaded.map(f => f.path));
      throw error;
    }
    res.status(201).json({ ok: true });
  }));

  app.post('/api/orders', requireUser, handle(async (req, res) => {
    if (req.user.role !== 'customer') throw new RuleError('forbidden');
    const body = req.body || {};
    const lines = Array.isArray(body.lines)
      ? body.lines.map(line => ({ variantId: Number(line?.variantId), qty: Number(line?.qty) }))
      : [];
    const legacyFulfillment = body.fulfillmentType === undefined;
    const fulfillmentType = body.fulfillmentType === 'pickup' ? 'pickup' : body.fulfillmentType === 'delivery' || legacyFulfillment ? 'delivery' : '';
    const details = body.deliveryDetails && typeof body.deliveryDetails === 'object' ? body.deliveryDetails : {};
    let pickupLocation = null;
    if (!fulfillmentType || typeof body.delivery !== 'string' || !body.delivery.trim() || body.delivery.length > 500 ||
        typeof body.requestKey !== 'string' || !body.requestKey || body.requestKey.length > 100 ||
        (body.paymentRef && (typeof body.paymentRef !== 'string' || body.paymentRef.length > 100)) ||
        (body.voucherId != null && (!Number.isInteger(Number(body.voucherId)) || Number(body.voucherId) < 1))) {
      throw new RuleError('invalid_input');
    }
    if (fulfillmentType === 'pickup') {
      const locationId = Number(body.pickupLocationId);
      if (!Number.isInteger(locationId) || locationId < 1) throw new RuleError('invalid_input');
      pickupLocation = (await authorizedPickupLocations()).find(location => location.id === locationId);
      if (!pickupLocation) throw new RuleError('invalid_input');
    } else if (!legacyFulfillment && (!validFulfillmentField(details.phone, 40) || !validFulfillmentField(details.town, 120) ||
      !validFulfillmentField(details.address, 500) || (details.instructions !== undefined && (typeof details.instructions !== 'string' || details.instructions.length > 300)))) {
      throw new RuleError('invalid_input');
    }
    const deliverySummary = fulfillmentType === 'pickup'
      ? `Pickup · ${pickupLocation.name}${pickupLocation.address ? ` · ${pickupLocation.address}` : ''}`
      : legacyFulfillment ? body.delivery.trim()
        : `Delivery · ${details.phone.trim()} · ${details.town.trim()} · ${details.address.trim()}${details.instructions?.trim() ? ` · ${details.instructions.trim()}` : ''}`;
    const orderId = await shop.placeOrder(db, req.user, lines, {
      demo,
      delivery: deliverySummary,
      requestKey: body.requestKey,
      ref: body.ref,
      paymentRef: body.paymentRef?.trim().toUpperCase(),
      voucherId: body.voucherId == null ? null : Number(body.voucherId),
      fulfillmentType,
    });
    checkDb(await db.from('orders').update({
      fulfillment_type: fulfillmentType,
      pickup_location_id: pickupLocation?.id || null,
      pickup_location_name: pickupLocation?.name || '',
      pickup_location_address: pickupLocation?.address || '',
      delivery_phone: fulfillmentType === 'delivery' && !legacyFulfillment ? details.phone.trim() : '',
      delivery_town: fulfillmentType === 'delivery' && !legacyFulfillment ? details.town.trim() : '',
      delivery_address: fulfillmentType === 'delivery' && !legacyFulfillment ? details.address.trim() : '',
      delivery_instructions: fulfillmentType === 'delivery' && !legacyFulfillment ? (details.instructions || '').trim() : '',
    }).eq('id', orderId));
    const order = checkDb(await db.from('orders').select('payment_status').eq('id', orderId).single());
    res.status(201).json({ orderId, paymentStatus: order.payment_status });
  }));

  app.get('/api/orders', requireUser, handle(async (req, res) => {
    res.json({ orders: await shop.ordersFor(db, req.user.id, langOf(req)) });
  }));

  app.get('/api/referrals', requireUser, handle(async (req, res) => {
    const [settings, products, referredUsers, credits] = await Promise.all([
      db0.getSettings(db),
      db.from('products').select('*').eq('active', 1).order('id'),
      db.from('users').select('id,name,created_at').eq('referred_by', req.user.id).order('id', { ascending: false }),
      db.from('referral_credits').select('referred_id,product_id').eq('referrer_id', req.user.id),
    ]);
    const activeProducts = checkDb(products);
    const refs = checkDb(referredUsers);
    const creditRows = checkDb(credits);
    const progress = await Promise.all(activeProducts.map(async product => ({
      productId: product.id,
      productName: shop.pick(langOf(req), 'name', product),
      ...await shop.rewardState(db, req.user.id, product.id),
    })));
    const referrals = [];
    if (refs.length) {
      const ids = refs.map(user => user.id);
      const purchases = checkDb(await db.from('orders').select('user_id').in('user_id', ids).eq('payment_status', 'paid'));
      const creditsByUser = new Map();
      for (const credit of creditRows) creditsByUser.set(credit.referred_id, (creditsByUser.get(credit.referred_id) || 0) + 1);
      const purchasesByUser = new Map();
      for (const order of purchases) purchasesByUser.set(order.user_id, (purchasesByUser.get(order.user_id) || 0) + 1);
      referrals.push(...refs.map(user => ({
        name: user.name,
        created_at: user.created_at,
        purchases: purchasesByUser.get(user.id) || 0,
        credited: creditsByUser.get(user.id) || 0,
      })));
    }
    const referredCountResult = await db.from('users').select('id', { count: 'exact', head: true }).eq('referred_by', req.user.id);
    if (referredCountResult.error) throw new Error(`Unable to count referrals: ${referredCountResult.error.message}`);
    const referredCount = referredCountResult.count || 0;
    res.json({
      code: req.user.referral_code,
      link: `${publicSiteUrl(req)}/?ref=${encodeURIComponent(req.user.referral_code)}`,
      referredCount,
      rewardsClaimed: req.user.rewards_claimed,
      required: settings.required,
      rewardUnits: settings.rewardUnits,
      progress,
      referrals,
      maxRewards: settings.maxRewards,
      enabled: settings.enabled,
      mixed: settings.mixed,
    });
  }));

  app.post('/api/referrals/invite', requireUser, handle(async (req, res) => {
    const emails = [...new Set((Array.isArray(req.body?.emails) ? req.body.emails : [])
      .map(value => String(value).trim().toLowerCase())
      .filter(value => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)))].slice(0, 10);
    if (!emails.length) return res.status(400).json({ error: 'no_valid_emails' });
    let sent = 0;
    for (const email of emails) {
      checkDb(await db.from('invites').insert({ referrer_id: req.user.id, email }));
      const result = await sendReferralInvite({
        to: email, lang: req.user.lang, senderName: req.user.name,
        code: req.user.referral_code, siteUrl: publicSiteUrl(req),
      });
      if (result.sent) sent++;
    }
    res.json({ sent, queued: emails.length, demo: !process.env.SMTP_HOST });
  }));

  app.post('/api/rewards/claim', requireUser, handle(async (req, res) => {
    const body = req.body || {};
    if (req.user.role !== 'customer' || typeof body.delivery !== 'string' || !body.delivery.trim() ||
        body.delivery.length > 500 || typeof body.requestKey !== 'string' ||
        !body.requestKey || body.requestKey.length > 100) {
      throw new RuleError('invalid_input');
    }
    const orderId = await shop.claimReward(db, {
      userId: req.user.id,
      productId: Number(body.productId),
      variantId: Number(body.variantId),
      delivery: body.delivery.trim(),
      requestKey: body.requestKey,
      source: body.source,
    });
    res.status(201).json({ orderId });
  }));

  app.get('/api/loyalty', requireUser, handle(async (req, res) => {
    if (req.user.role !== 'customer') throw new RuleError('forbidden');
    const [wallet, rewards, config] = await Promise.all([
      db.rpc('loyalty_wallet', { p_user_id: req.user.id }),
      db.from('loyalty_rewards').select('*').eq('active', true).order('points_cost'),
      db.from('loyalty_configuration').select('enabled,delivery_fee_kes').eq('singleton', true).single(),
    ]);
    res.json({
      wallet: checkDb(wallet),
      rewards: checkDb(rewards),
      enabled: checkDb(config).enabled,
    });
  }));

  app.post('/api/loyalty/redeem', requireUser, handle(async (req, res) => {
    const body = req.body || {};
    if (req.user.role !== 'customer' || !Number.isInteger(Number(body.rewardId)) ||
        Number(body.rewardId) < 1 || typeof body.requestKey !== 'string' ||
        !body.requestKey || body.requestKey.length > 100 ||
        (body.variantId != null && (!Number.isInteger(Number(body.variantId)) || Number(body.variantId) < 1))) {
      throw new RuleError('invalid_input');
    }
    const voucher = checkDb(await db.rpc('loyalty_redeem', {
      p_user_id: req.user.id,
      p_reward_id: Number(body.rewardId),
      p_variant_id: body.variantId == null ? null : Number(body.variantId),
      p_request_key: body.requestKey,
    }));
    res.status(201).json({ voucher });
  }));

  app.patch('/api/loyalty/notifications/:id', requireUser, handle(async (req, res) => {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id < 1) throw new RuleError('invalid_input');
    checkDb(await db.from('loyalty_notifications').update({ read_at: new Date().toISOString() })
      .eq('id', id).eq('user_id', req.user.id));
    res.json({ ok: true });
  }));

  app.get('/api/admin/summary', requireAdmin, handle(async (req, res) => {
    const [summaryResult, ordersResult] = await Promise.all([
      db.rpc('admin_summary'),
      db.from('orders')
        .select('id,user_id,total_kes,created_at,status,payment_status')
        .order('created_at', { ascending: false })
        .limit(6),
    ]);
    const summary = checkDb(summaryResult);
    const recentOrders = checkDb(ordersResult);
    const userIds = [...new Set(recentOrders.map(order => order.user_id))];
    const users = userIds.length
      ? checkDb(await db.from('users').select('id,name').in('id', userIds))
      : [];
    const nameById = new Map(users.map(user => [user.id, user.name]));
    const recentTransactions = recentOrders.map(order => ({
      id: order.id,
      customer: nameById.get(order.user_id) || '',
      totalKes: Number(order.total_kes),
      createdAt: order.created_at,
      status: order.status,
      paymentStatus: order.payment_status,
    }));
    res.json({ ...summary, recentTransactions, settings: await db0.getSettings(db) });
  }));

  app.get('/api/admin/settings', requireAdmin, handle(async (req, res) => {
    res.json({ settings: await db0.getSettings(db) });
  }));

  app.put('/api/admin/settings', requireAdmin, handle(async (req, res) => {
    checkDb(await db.rpc('save_reward_settings', { p_admin_id: req.user.id, p_settings: req.body || {} }));
    res.json({ settings: await db0.getSettings(db) });
  }));

  app.get('/api/admin/loyalty', requireAdmin, handle(async (req, res) => {
    const [config, rules, campaigns, rewards, analytics] = await Promise.all([
      db.from('loyalty_configuration').select('*').eq('singleton', true).single(),
      db.from('loyalty_rules').select('*').order('id', { ascending: false }),
      db.from('loyalty_campaigns').select('*').order('id', { ascending: false }),
      db.from('loyalty_rewards').select('*').order('id', { ascending: false }),
      db.rpc('admin_loyalty_analytics', { p_admin_id: req.user.id }),
    ]);
    res.json({
      config: checkDb(config),
      rules: checkDb(rules),
      campaigns: checkDb(campaigns),
      rewards: checkDb(rewards),
      analytics: checkDb(analytics),
    });
  }));

  app.put('/api/admin/loyalty/config', requireAdmin, handle(async (req, res) => {
    const body = req.body || {};
    const integerFields = {
      earnSpendKes: [1, 1000000],
      earnPoints: [0, 1000000],
      purchaseBonusPoints: [0, 1000000],
      registrationPoints: [0, 1000000],
      firstPurchasePoints: [0, 1000000],
      referrerPoints: [0, 1000000],
      referredPoints: [0, 1000000],
      referralMinOrderKes: [0, 100000000],
      referralMaxPerCustomer: [0, 1000000],
      referralValidDays: [0, 3650],
      pointsExpireDays: [0, 3650],
      maxRedemptionsPerUser: [0, 1000000],
      deliveryFeeKes: [0, 100000000],
    };
    for (const [field, [min, max]] of Object.entries(integerFields)) {
      if (body[field] !== undefined && (!Number.isInteger(body[field]) || body[field] < min || body[field] > max)) {
        throw new RuleError('invalid_input');
      }
    }
    if (body.enabled !== undefined && typeof body.enabled !== 'boolean') throw new RuleError('invalid_input');
    if (body.referralQualification !== undefined && !['registration', 'first_purchase'].includes(body.referralQualification)) throw new RuleError('invalid_input');
    if (body.purchaseQualification !== undefined && !['payment', 'delivery'].includes(body.purchaseQualification)) throw new RuleError('invalid_input');
    checkDb(await db.rpc('admin_save_loyalty_configuration', {
      p_admin_id: req.user.id,
      p_config: body,
    }));
    res.json({ ok: true });
  }));

  app.get('/api/admin/loyalty/export', requireAdmin, handle(async (_req, res) => {
    const entries = checkDb(await db.from('loyalty_ledger')
      .select('id,user_id,points_delta,entry_type,status,description,order_id,created_at')
      .order('id', { ascending: false }).limit(10000));
    const userIds = [...new Set(entries.map(entry => entry.user_id))];
    const users = userIds.length
      ? checkDb(await db.from('users').select('id,name,email').in('id', userIds))
      : [];
    const userById = new Map(users.map(user => [user.id, user]));
    const escapeCsv = value => `"${String(value ?? '').replaceAll('"', '""')}"`;
    const rows = [
      ['id', 'user_id', 'customer_name', 'customer_email', 'points', 'type', 'status', 'description', 'order_id', 'created_at'],
      ...entries.map(entry => {
        const user = userById.get(entry.user_id) || {};
        return [entry.id, entry.user_id, user.name, user.email, entry.points_delta, entry.entry_type,
          entry.status, entry.description, entry.order_id, entry.created_at];
      }),
    ];
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename="sokogo-loyalty-ledger.csv"');
    res.end(rows.map(row => row.map(escapeCsv).join(',')).join('\r\n'));
  }));

  app.post('/api/admin/loyalty/adjustments', requireAdmin, handle(async (req, res) => {
    const body = req.body || {};
    if (!Number.isInteger(Number(body.userId)) || Number(body.userId) < 1 ||
        !Number.isInteger(body.points) || body.points === 0 || Math.abs(body.points) > 1000000 ||
        typeof body.reason !== 'string' || !body.reason.trim() || body.reason.trim().length > 240) {
      throw new RuleError('invalid_input');
    }
    checkDb(await db.rpc('admin_adjust_loyalty_points', {
      p_admin_id: req.user.id,
      p_user_id: Number(body.userId),
      p_points: body.points,
      p_reason: body.reason.trim(),
    }));
    res.json({ ok: true });
  }));

  app.post('/api/admin/loyalty/rules', requireAdmin, handle(async (req, res) => {
    const body = req.body || {};
    const eventTypes = ['purchase', 'registration', 'first_purchase', 'referral_registration', 'referral_purchase'];
    const productId = body.productId == null || body.productId === '' ? null : Number(body.productId);
    if (typeof body.name !== 'string' || !body.name.trim() || body.name.trim().length > 100 ||
        !eventTypes.includes(body.eventType) || (productId != null && (!Number.isInteger(productId) || productId < 1)) ||
        !validCategory(body.category || null) || !Number.isInteger(body.points) || body.points < 0 || body.points > 1000000 ||
        !Number.isFinite(body.multiplier ?? 1) || (body.multiplier ?? 1) < 0 || (body.multiplier ?? 1) > 1000 ||
        !Number.isInteger(body.minOrderKes ?? 0) || (body.minOrderKes ?? 0) < 0 ||
        !validDate(body.startsAt) || !validDate(body.endsAt) ||
        (body.active !== undefined && typeof body.active !== 'boolean')) throw new RuleError('invalid_input');
    const row = {
      name: body.name.trim(), event_type: body.eventType, product_id: productId,
      category: body.category || null, points: body.points, multiplier: body.multiplier ?? 1,
      min_order_kes: body.minOrderKes ?? 0, starts_at: body.startsAt || null,
      ends_at: body.endsAt || null, active: body.active ?? true,
    };
    checkDb(await db.from('loyalty_rules').insert(row));
    await audit(req.user.id, 'loyalty_rule_create', row);
    res.status(201).json({ ok: true });
  }));

  app.patch('/api/admin/loyalty/rules/:id', requireAdmin, handle(async (req, res) => {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id < 1 || typeof req.body?.active !== 'boolean') throw new RuleError('invalid_input');
    checkDb(await db.from('loyalty_rules').update({ active: req.body.active }).eq('id', id));
    await audit(req.user.id, 'loyalty_rule_toggle', { id, active: req.body.active });
    res.json({ ok: true });
  }));

  app.delete('/api/admin/loyalty/rules/:id', requireAdmin, handle(async (req, res) => {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id < 1) throw new RuleError('invalid_input');
    checkDb(await db.from('loyalty_rules').delete().eq('id', id));
    await audit(req.user.id, 'loyalty_rule_delete', { id });
    res.json({ ok: true });
  }));

  app.post('/api/admin/loyalty/campaigns', requireAdmin, handle(async (req, res) => {
    const body = req.body || {};
    const productId = body.productId == null || body.productId === '' ? null : Number(body.productId);
    if (typeof body.name !== 'string' || !body.name.trim() || body.name.trim().length > 100 ||
        (productId != null && (!Number.isInteger(productId) || productId < 1)) ||
        !validCategory(body.category || null) || !Number.isInteger(body.bonusPoints) ||
        body.bonusPoints < 0 || body.bonusPoints > 1000000 ||
        !Number.isFinite(body.multiplier ?? 1) || (body.multiplier ?? 1) < 1 || (body.multiplier ?? 1) > 1000 ||
        !validDate(body.startsAt) || !validDate(body.endsAt)) throw new RuleError('invalid_input');
    const row = {
      name: body.name.trim(), product_id: productId, category: body.category || null,
      bonus_points: body.bonusPoints, multiplier: body.multiplier ?? 1,
      starts_at: body.startsAt || null, ends_at: body.endsAt || null, active: body.active ?? true,
    };
    checkDb(await db.from('loyalty_campaigns').insert(row));
    await audit(req.user.id, 'loyalty_campaign_create', row);
    res.status(201).json({ ok: true });
  }));

  app.patch('/api/admin/loyalty/campaigns/:id', requireAdmin, handle(async (req, res) => {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id < 1 || typeof req.body?.active !== 'boolean') throw new RuleError('invalid_input');
    checkDb(await db.from('loyalty_campaigns').update({ active: req.body.active }).eq('id', id));
    await audit(req.user.id, 'loyalty_campaign_toggle', { id, active: req.body.active });
    res.json({ ok: true });
  }));

  app.delete('/api/admin/loyalty/campaigns/:id', requireAdmin, handle(async (req, res) => {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id < 1) throw new RuleError('invalid_input');
    checkDb(await db.from('loyalty_campaigns').delete().eq('id', id));
    await audit(req.user.id, 'loyalty_campaign_delete', { id });
    res.json({ ok: true });
  }));

  app.post('/api/admin/loyalty/rewards', requireAdmin, handle(async (req, res) => {
    const body = req.body || {};
    const types = ['fixed_discount', 'percentage_discount', 'free_product', 'free_delivery'];
    const productId = body.productId == null || body.productId === '' ? null : Number(body.productId);
    const validValue = body.rewardType === 'fixed_discount'
      ? Number.isInteger(body.discountValue) && body.discountValue > 0 && body.discountValue <= 100000000
      : body.rewardType === 'percentage_discount'
        ? Number.isInteger(body.discountValue) && body.discountValue >= 1 && body.discountValue <= 90
        : body.discountValue === 0;
    if (typeof body.name !== 'string' || !body.name.trim() || body.name.trim().length > 100 ||
        typeof (body.description || '') !== 'string' || (body.description || '').length > 500 ||
        !types.includes(body.rewardType) || !Number.isInteger(body.pointsCost) ||
        body.pointsCost < 1 || body.pointsCost > 100000000 || !validValue ||
        (body.rewardType === 'free_product' ? !Number.isInteger(productId) || productId < 1 : productId != null) ||
        !Number.isInteger(body.inventoryLimit ?? 0) || (body.inventoryLimit ?? 0) < 0 ||
        !Number.isInteger(body.validDays ?? 30) || (body.validDays ?? 30) < 1 || (body.validDays ?? 30) > 3650) {
      throw new RuleError('invalid_input');
    }
    checkDb(await db.from('loyalty_rewards').insert({
      name: body.name.trim(), description: (body.description || '').trim(),
      reward_type: body.rewardType, points_cost: body.pointsCost,
      discount_value: body.discountValue, product_id: productId,
      inventory_limit: body.inventoryLimit ?? 0, valid_days: body.validDays ?? 30,
      active: true,
    }));
    await audit(req.user.id, 'loyalty_reward_create', {
      name: body.name.trim(), type: body.rewardType, pointsCost: body.pointsCost,
    });
    res.status(201).json({ ok: true });
  }));

  app.patch('/api/admin/loyalty/rewards/:id', requireAdmin, handle(async (req, res) => {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id < 1 || typeof req.body?.active !== 'boolean') throw new RuleError('invalid_input');
    checkDb(await db.from('loyalty_rewards').update({ active: req.body.active }).eq('id', id));
    await audit(req.user.id, 'loyalty_reward_toggle', { id, active: req.body.active });
    res.json({ ok: true });
  }));

  app.patch('/api/admin/customers/:id/loyalty', requireAdmin, handle(async (req, res) => {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id < 1 || typeof req.body?.suspended !== 'boolean') throw new RuleError('invalid_input');
    checkDb(await db.from('users').update({ loyalty_suspended: req.body.suspended })
      .eq('id', id).eq('role', 'customer'));
    await audit(req.user.id, 'loyalty_customer_suspension', { userId: id, suspended: req.body.suspended });
    res.json({ ok: true });
  }));

  app.get('/api/distributor-recruitment', handle(async (req,res) => {
    res.json(checkDb(await db.from('distributor_recruitment').select('*').eq('singleton',true).single()));
  }));
  app.get('/api/distributor-application', requireUser, handle(async(req,res)=>{
    const application=checkDb(await db.from('distributor_applications').select('id,answers,status,applicant_message,created_at,updated_at').eq('user_id',req.user.id).maybeSingle());
    const profile=checkDb(await db.from('distributor_profiles').select('code,active').eq('user_id',req.user.id).maybeSingle());
    res.json({application,profile});
  }));
  app.put('/api/distributor-application',requireUser,handle(async(req,res)=>{
    if(req.user.role!=='customer') throw new RuleError('forbidden');
    const config=checkDb(await db.from('distributor_recruitment').select('*').eq('singleton',true).single());
    const existing=checkDb(await db.from('distributor_applications').select('*').eq('user_id',req.user.id).maybeSingle());
    if(!config.accepting || (existing && !['draft','information_requested'].includes(existing.status))) throw new RuleError('invalid_transition');
    const {answers,submit=false,acceptTerms=false}=req.body||{};
    if(!answers || typeof answers!=='object' || Array.isArray(answers) || typeof submit!=='boolean')throw new RuleError('invalid_input');
    const cleaned={};
    for(const q of config.questions){ const value=answers[q.id]??'';if(typeof value!=='string'||value.length>4000 || (submit && q.required && !value.trim()))throw new RuleError('invalid_input');cleaned[q.id]=value; }
    if(submit && acceptTerms!==true)throw new RuleError('invalid_input');
    const row={answers:cleaned,status:submit?'submitted':'draft',terms_snapshot:submit?config.terms:'',updated_at:new Date().toISOString()};
    if(existing){const result=checkDb(await db.from('distributor_applications').update(row).eq('id',existing.id).eq('status',existing.status).select('id'));if(!result.length)throw new RuleError('invalid_transition');}
    else checkDb(await db.from('distributor_applications').insert({...row,user_id:req.user.id}));
    res.json({ok:true});
  }));
  app.get('/api/admin/distributors',requireAdmin,handle(async(req,res)=>{
    const [config,applications,profiles]=await Promise.all([db.from('distributor_recruitment').select('*').eq('singleton',true).single(),db.from('distributor_applications').select('*').order('id',{ascending:false}),db.from('distributor_profiles').select('*')]);
    res.json({config:checkDb(config),applications:checkDb(applications),profiles:checkDb(profiles)});
  }));
  app.put('/api/admin/distributor-recruitment',requireAdmin,handle(async(req,res)=>{
    const {title,content,terms,accepting,questions}=req.body||{};
    if(typeof title!=='string'||!title.trim()||title.length>150||typeof content!=='string'||content.length>20000||typeof terms!=='string'||terms.length>20000||typeof accepting!=='boolean'||!Array.isArray(questions)||questions.length>50)throw new RuleError('invalid_input');
    const ids=new Set();for(const q of questions){if(!q||typeof q.id!=='string'||!/^[a-zA-Z][a-zA-Z0-9_]{0,49}$/.test(q.id)||ids.has(q.id)||typeof q.label!=='string'||!q.label.trim()||q.label.length>200||typeof q.required!=='boolean')throw new RuleError('invalid_input');ids.add(q.id);}
    checkDb(await db.from('distributor_recruitment').update({title,content,terms,accepting,questions:questions.map(({id,label,required})=>({id,label,required}))}).eq('singleton',true));res.json({ok:true});
  }));
  app.patch('/api/admin/distributor-applications/:id',requireAdmin,handle(async(req,res)=>{
    const {status,message='',notes=''}=req.body||{};
    if(!['under_verification','information_requested','approved','rejected'].includes(status)||typeof message!=='string'||message.length>4000||typeof notes!=='string'||notes.length>10000)throw new RuleError('invalid_input');
    checkDb(await db.rpc('review_distributor_application',{p_id:Number(req.params.id),p_status:status,p_message:message,p_notes:notes}));res.json({ok:true});
  }));

  app.get('/api/admin/locations', requireAdmin, handle(async (req, res) => {
    const [locations, classifications, assignments] = await Promise.all([
      db.from('business_locations').select('*').order('id'),
      db.from('location_classifications').select('*').order('id'),
      db.from('business_location_classifications').select('*'),
    ]);
    res.json({ locations: checkDb(locations), classifications: checkDb(classifications), assignments: checkDb(assignments) });
  }));
  app.post('/api/admin/location-classifications', requireAdmin, handle(async (req, res) => {
    const { name, description = '' } = req.body || {};
    if (typeof name !== 'string' || !name.trim() || name.trim().length > 100 || typeof description !== 'string' || description.length > 1000) throw new RuleError('invalid_input');
    checkDb(await db.from('location_classifications').insert({ name: name.trim(), description }));
    res.status(201).json({ ok: true });
  }));
  app.put('/api/admin/locations/:id', requireAdmin, handle(async (req, res) => {
    const { name, address = '', active = false, classifications } = req.body || {};
    const id = req.params.id === 'new' ? null : Number(req.params.id);
    if ((id !== null && (!Number.isSafeInteger(id) || id < 1)) || typeof name !== 'string' || !name.trim() || name.trim().length > 150 || typeof address !== 'string' || address.length > 1000 || typeof active !== 'boolean' || !Array.isArray(classifications) || !classifications.length || classifications.length > 50 || classifications.some(id => !Number.isSafeInteger(id) || id < 1)) throw new RuleError('invalid_input');
    const allowed = checkDb(await db.from('location_classifications').select('id').in('id', classifications));
    if (classifications.some(id => !allowed.some(c => c.id === id))) throw new RuleError('invalid_input');
    const locationId = checkDb(await db.rpc('save_business_location', { p_id: id, p_name: name, p_address: address, p_active: active, p_classes: classifications }));
    res.json({ id: locationId });
  }));

  app.put('/api/admin/showroom/:id/media',requireAdmin,handle(async(req,res)=>{
    const id=Number(req.params.id);const product=checkDb(await db.from('products').select('id').eq('id',id).maybeSingle());if(!product)throw new RuleError('not_found');
    const bytes=req.body;const mime=String(req.headers['content-type']||'').split(';')[0];
    const formats={'image/jpeg':['jpg',b=>b[0]===255&&b[1]===216],'image/png':['png',b=>b.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10]))],'image/webp':['webp',b=>b.toString('ascii',0,4)==='RIFF'&&b.toString('ascii',8,12)==='WEBP'],'video/mp4':['mp4',b=>b.toString('ascii',4,8)==='ftyp'],'application/pdf':['pdf',b=>b.toString('ascii',0,5)==='%PDF-']};
    const format=formats[mime];if(!Buffer.isBuffer(bytes)||bytes.length<12||bytes.length>4194304||!format||!format[1](bytes))throw new RuleError('invalid_input');
    const path=`${id}/${require('node:crypto').randomUUID()}.${format[0]}`;
    checkDb(await db.storage.from('showroom-media').upload(path,bytes,{contentType:mime,upsert:false,cacheControl:'31536000'}));
    res.status(201).json({url:db.storage.from('showroom-media').getPublicUrl(path).data.publicUrl,type:mime.startsWith('image/')?'image':mime==='video/mp4'?'video':'guide'});
  }));

  app.get('/api/showroom', handle(async (req,res)=>{
    res.json({records:checkDb(await db.from('product_showrooms').select('*').eq('published',true))});
  }));
  app.get('/api/admin/showrooms',requireAdmin,handle(async(req,res)=>{
    res.json({records:checkDb(await db.from('product_showrooms').select('product_id,published,updated_at'))});
  }));
  app.get('/api/admin/showroom/:id/draft',requireAdmin,handle(async(req,res)=>{
    res.json({draft:checkDb(await db.from('showroom_editor_drafts').select('*').eq('product_id',Number(req.params.id)).eq('admin_id',req.user.id).maybeSingle())});
  }));
  app.put('/api/admin/showroom/:id/draft',requireAdmin,handle(async(req,res)=>{
    const {content,tab,language}=req.body||{};const id=Number(req.params.id);
    if(!Number.isSafeInteger(id)||id<1||!content||typeof content!=='object'||Array.isArray(content)||JSON.stringify(content).length>90000||!['education','variants','media','merchandising','seo','preview'].includes(tab)||!['en','sw','zh'].includes(language))throw new RuleError('invalid_input');
    checkDb(await db.from('showroom_editor_drafts').upsert({product_id:id,admin_id:req.user.id,content,editor_tab:tab,language,updated_at:new Date().toISOString()},{onConflict:'product_id,admin_id'}));res.json({ok:true});
  }));
  app.delete('/api/admin/showroom/:id/draft',requireAdmin,handle(async(req,res)=>{
    checkDb(await db.from('showroom_editor_drafts').delete().eq('product_id',Number(req.params.id)).eq('admin_id',req.user.id));res.json({ok:true});
  }));
  app.get('/api/admin/showroom/:id',requireAdmin,handle(async(req,res)=>{
    res.json({record:checkDb(await db.from('product_showrooms').select('*').eq('product_id',Number(req.params.id)).maybeSingle())});
  }));
  app.put('/api/admin/showroom/:id',requireAdmin,handle(async(req,res)=>{
    const id=Number(req.params.id);if(!Number.isSafeInteger(id)||id<1||typeof req.body?.published!=='boolean')throw new RuleError('invalid_input');
    let content;try{content=require('./showroom').validateShowroom(req.body.content);}catch{throw new RuleError('invalid_input');}
    const product=checkDb(await db.from('products').select('id').eq('id',id).maybeSingle());if(!product)throw new RuleError('not_found');
    const variants=checkDb(await db.from('variants').select('id').eq('product_id',id));
    const assigned=[...Object.keys(content.variantDetails).map(Number),...content.media.filter(m=>m.variantId).map(m=>m.variantId)];
    if(assigned.some(id=>!variants.some(v=>v.id===id)))throw new RuleError('invalid_input');
    checkDb(await db.from('product_showrooms').upsert({product_id:id,published:req.body.published,content,updated_at:new Date().toISOString()}));
    await audit(req.user.id,'showroom_updated',String(id));res.json({ok:true});
  }));
  app.get('/api/merchandiser',handle(async(req,res)=>{
    const products=await shop.listProducts(db,langOf(req));const records=checkDb(await db.from('product_showrooms').select('*').eq('published',true));
    products.forEach(p=>p.showroom=records.find(r=>r.product_id===p.id));
    const budget=req.query.budget==null||req.query.budget===''?Infinity:Number(req.query.budget);if(budget<0||Number.isNaN(budget))throw new RuleError('invalid_input');
    res.json({recommendations:require('./showroom').recommend(products,{purpose:req.query.purpose||'',budget,fragrance:req.query.fragrance||''})});
  }));

  app.get('/api/admin/products', requireAdmin, handle(async (req, res) => {
    res.json({ products: await shop.listProducts(db, langOf(req), { includeInactive: true }) });
  }));

  app.put('/api/admin/products/:id/price-sheet',requireAdmin,handle(async(req,res)=>{
    const id=Number(req.params.id),rows=req.body?.rows;
    if(!Number.isSafeInteger(id)||id<1||!Array.isArray(rows)||!rows.length||rows.length>100)throw new RuleError('invalid_input');
    const seen=new Set();for(const r of rows){if(!r||typeof r.groupName!=='string'||r.groupName.length>200||typeof r.label!=='string'||!r.label.trim()||r.label.length>100||!Number.isInteger(r.priceKes)||r.priceKes<1||!Number.isInteger(r.stock)||r.stock<0||typeof r.imageUrl!=='string'||r.imageUrl.length>2000||(r.imageUrl&&!/^https:\/\//i.test(r.imageUrl))||(r.id!=null&&(!Number.isSafeInteger(r.id)||r.id<1||seen.has(r.id))))throw new RuleError('invalid_input');if(r.id)seen.add(r.id);}
    checkDb(await db.rpc('save_product_price_sheet',{p_admin_id:req.user.id,p_product_id:id,p_rows:rows}));res.json({ok:true});
  }));

  app.put('/api/admin/products/:id', requireAdmin, handle(async (req, res) => {
    const id = Number(req.params.id);
    const body = req.body || {};
    if (!Number.isInteger(id) || !Array.isArray(body.variants || [])) throw new RuleError('invalid_input');
    if (body.imageUrl !== undefined && (typeof body.imageUrl !== 'string' || body.imageUrl.length > 1000 ||
        (body.imageUrl && !/^https:\/\//i.test(body.imageUrl)))) throw new RuleError('invalid_input');
    const languageCodes = ['en', 'sw', 'zh'];
    if (body.names !== undefined && (!body.names || languageCodes.some(language =>
      typeof body.names[language] !== 'string' || !body.names[language].trim() || body.names[language].length > 100))) {
      throw new RuleError('invalid_input');
    }
    if (body.descriptions !== undefined && (!body.descriptions || languageCodes.some(language =>
      typeof body.descriptions[language] !== 'string' || body.descriptions[language].length > 2000))) throw new RuleError('invalid_input');
    if (body.name !== undefined && (typeof body.name !== 'string' || !body.name.trim() || body.name.length > 100)) throw new RuleError('invalid_input');
    if (body.description !== undefined && (typeof body.description !== 'string' || body.description.length > 2000)) throw new RuleError('invalid_input');
    if (body.category !== undefined && !validCategory(body.category)) throw new RuleError('invalid_input');
    for (const variant of body.variants || []) {
      if ((variant.groupName !== undefined && (typeof variant.groupName !== 'string' || variant.groupName.length > 200)) || (variant.label !== undefined && (typeof variant.label !== 'string' || !variant.label.trim() || variant.label.length > 100))) throw new RuleError('invalid_input');
      if (!Number.isInteger(variant.priceKes) || variant.priceKes < 1 ||
          !Number.isInteger(variant.stock) || variant.stock < 0) throw new RuleError('invalid_input');
    }
    const productUpdate = {};
    if (body.active !== undefined) productUpdate.active = body.active ? 1 : 0;
    if (body.imageUrl !== undefined) productUpdate.image_url = body.imageUrl;
    if (body.category !== undefined) productUpdate.category = body.category;
    if (body.names) {
      productUpdate.name_en = body.names.en;
      productUpdate.name_sw = body.names.sw;
      productUpdate.name_zh = body.names.zh;
    }
    if (body.name !== undefined) productUpdate.name_en = body.name;
    if (body.descriptions) {
      productUpdate.desc_en = body.descriptions.en;
      productUpdate.desc_sw = body.descriptions.sw;
      productUpdate.desc_zh = body.descriptions.zh;
    }
    if (body.description !== undefined) productUpdate.desc_en = body.description;
    if (Object.keys(productUpdate).length) {
      const updated = checkDb(await db.from('products').update(productUpdate).eq('id', id).select('id').maybeSingle());
      if (!updated) throw new RuleError('not_found');
    }
    for (const variant of body.variants || []) {
      if (!Number.isSafeInteger(variant.id)) throw new RuleError('invalid_input');
      const variantUpdate = {
        price_kes: variant.priceKes,
        stock: variant.stock,
      };
      if (variant.groupName !== undefined) variantUpdate.group_name = variant.groupName.trim();
      if (variant.label !== undefined) variantUpdate.label_en = variant.label;
      const updated = checkDb(await db.from('variants').update(variantUpdate)
        .eq('id', variant.id).eq('product_id', id).select('id').maybeSingle());
      if (!updated) throw new RuleError('not_found');
    }
    await audit(req.user.id, 'product_update', { id, ...body });
    res.json({ ok: true });
  }));

  app.put('/api/admin/products/:id/image', requireAdmin, handle(async (req, res) => {
    const id = Number(req.params.id);
    const type = String(req.headers['content-type'] || '').split(';')[0].toLowerCase();
    const extensions = { 'image/png': '.png', 'image/jpeg': '.jpg', 'image/webp': '.webp' };
    const image = req.body;
    if (!Number.isInteger(id) || !extensions[type] || !Buffer.isBuffer(image) ||
        image.length < 16 || image.length > 4 * 1024 * 1024) throw new RuleError('invalid_image');
    const png = type === 'image/png' && image.subarray(0, 8).equals(Buffer.from([137,80,78,71,13,10,26,10])) && image.toString('ascii', 12, 16) === 'IHDR';
    const jpeg = type === 'image/jpeg' && image[0] === 0xff && image[1] === 0xd8 && image[2] === 0xff;
    const webp = type === 'image/webp' && image.toString('ascii', 0, 4) === 'RIFF' && image.toString('ascii', 8, 12) === 'WEBP';
    if (!png && !jpeg && !webp) throw new RuleError('invalid_image');
    const product = checkDb(await db.from('products').select('image_url').eq('id', id).maybeSingle());
    if (!product) throw new RuleError('invalid_image');
    const imageUrl = await storage.saveProductImage(db, { image, contentType: type, extension: extensions[type] });
    try {
      const updated = checkDb(await db.from('products').update({ image_url: imageUrl }).eq('id', id).select('id').maybeSingle());
      if (!updated) throw new RuleError('not_found');
      await audit(req.user.id, 'product_image_update', { id, imageUrl });
    } catch (error) {
      try { await storage.removeProductImage(db, imageUrl); }
      catch (cleanupError) { console.error('Unable to remove unreferenced product image', cleanupError); }
      throw error;
    }
    if (product.image_url && product.image_url !== imageUrl) {
      try { await storage.removeProductImage(db, product.image_url); }
      catch (error) { console.error('Unable to remove replaced product image', error); }
    }
    res.json({ imageUrl });
  }));

  app.get('/api/admin/promotions', requireAdmin, handle(async (req, res) => {
    res.json({ promotions: checkDb(await db.from('promotions').select('*').order('id', { ascending: false })) });
  }));

  app.post('/api/admin/promotions', requireAdmin, handle(async (req, res) => {
    const { productId, pct, startsAt, endsAt } = req.body || {};
    const product = await db.from('products').select('id').eq('id', Number(productId)).maybeSingle();
    if (!Number.isInteger(pct) || pct < 1 || pct > 90 || !checkDb(product) ||
        (startsAt && !Number.isFinite(Date.parse(startsAt))) ||
        (endsAt && !Number.isFinite(Date.parse(endsAt))) ||
        (startsAt && endsAt && Date.parse(startsAt) >= Date.parse(endsAt))) throw new RuleError('invalid_input');
    const promotion = checkDb(await db.from('promotions').insert({
      product_id: Number(productId),
      pct,
      active: 1,
      starts_at: startsAt ? new Date(startsAt).toISOString() : null,
      ends_at: endsAt ? new Date(endsAt).toISOString() : null,
    }).select('id').single());
    await audit(req.user.id, 'promotion_create', { ...req.body, id: promotion.id });
    res.status(201).json({ ok: true });
  }));

  app.patch('/api/admin/promotions/:id', requireAdmin, handle(async (req, res) => {
    checkDb(await db.from('promotions').update({ active: req.body?.active ? 1 : 0 }).eq('id', Number(req.params.id)));
    await audit(req.user.id, 'promotion_status', { id: Number(req.params.id), active: !!req.body?.active });
    res.json({ ok: true });
  }));

  app.delete('/api/admin/promotions/:id', requireAdmin, handle(async (req, res) => {
    checkDb(await db.from('promotions').delete().eq('id', Number(req.params.id)));
    await audit(req.user.id, 'promotion_delete', { id: Number(req.params.id) });
    res.json({ ok: true });
  }));

  app.get('/api/admin/orders', requireAdmin, handle(async (req, res) => {
    const orders = checkDb(await db.from('orders').select('*').order('id', { ascending: false }).limit(200));
    const userIds = [...new Set(orders.map(order => order.user_id))];
    const users = userIds.length
      ? checkDb(await db.from('users').select('id,name').in('id', userIds))
      : [];
    const nameById = new Map(users.map(user => [user.id, user.name]));
    const result = await Promise.all(orders.map(async order => ({
      id: order.id,
      customer: nameById.get(order.user_id),
      totalKes: order.total_kes,
      createdAt: order.created_at,
      ...shop.orderInfo(order),
      items: await shop.itemsOf(db, order.id, langOf(req)),
    })));
    res.json({ orders: result });
  }));

  app.get('/api/admin/customers', requireAdmin, handle(async (req, res) => {
    const settings = await db0.getSettings(db);
    const users = checkDb(await db.from('users').select('*').eq('role', 'customer').order('id', { ascending: false }).limit(500));
    const userIds = users.map(user => user.id);
    if (!userIds.length) return res.json({ customers: [] });
    const [allReferrals, progressRows, loyaltyRows] = await Promise.all([
      db.from('users').select('id,referred_by,name').in('referred_by', userIds),
      db.from('progress').select('user_id,product_id,count').in('user_id', userIds).gt('count', 0),
      db.from('loyalty_ledger').select('user_id,points_delta,status').in('user_id', userIds),
    ]);
    const referrals = checkDb(allReferrals);
    const progress = checkDb(progressRows);
    const loyaltyEntries = checkDb(loyaltyRows);
    const productIds = [...new Set(progress.map(row => row.product_id))];
    const productNameColumn = { en: 'name_en', sw: 'name_sw', zh: 'name_zh' }[langOf(req)];
    const products = productIds.length
      ? checkDb(await db.from('products').select(`id,${productNameColumn}`).in('id', productIds))
      : [];
    const productById = new Map(products.map(product => [product.id, product[productNameColumn]]));
    const referralsByUser = new Map();
    for (const referral of referrals) referralsByUser.set(referral.referred_by, (referralsByUser.get(referral.referred_by) || 0) + 1);
    const progressByUser = new Map();
    const balanceByUser = new Map();
    for (const entry of loyaltyEntries) {
      if (entry.status === 'posted') balanceByUser.set(entry.user_id, (balanceByUser.get(entry.user_id) || 0) + entry.points_delta);
    }
    for (const row of progress) {
      if (!progressByUser.has(row.user_id)) progressByUser.set(row.user_id, []);
      progressByUser.get(row.user_id).push({ name: productById.get(row.product_id), count: row.count });
    }
    res.json({ customers: users.map(user => ({
      id: user.id,
      name: user.name,
      email: user.email,
      code: user.referral_code,
      referredCount: referralsByUser.get(user.id) || 0,
      referrer: users.find(other => other.id === user.referred_by)?.name || null,
      rewardsClaimed: user.rewards_claimed,
      loyaltyPoints: Math.max(0, balanceByUser.get(user.id) || 0),
      loyaltySuspended: !!user.loyalty_suspended,
      required: settings.required,
      progress: progressByUser.get(user.id) || [],
    })) });
  }));

  app.post('/api/admin/orders/:id/confirm', requireAdmin, handle(async (req, res) => {
    const id = Number(req.params.id);
    const reference = req.body?.reference;
    if (typeof reference !== 'string' || !reference.trim()) throw new RuleError('invalid_input');
    const order = checkDb(await db.from('orders').select('total_kes').eq('id', id).maybeSingle());
    if (reference.trim().toUpperCase().startsWith('DEMO-') || !order || req.body.amount !== order.total_kes) {
      throw new RuleError('invalid_input');
    }
    await shop.confirmPayment(db, id, reference.trim().toUpperCase(), req.user.id);
    res.json({ ok: true });
  }));

  app.post('/api/admin/orders/:id/refund', requireAdmin, handle(async (req, res) => {
    const id = Number(req.params.id);
    const reason = req.body?.reason;
    if (!Number.isInteger(id) || id < 1 || typeof reason !== 'string' ||
        !reason.trim() || reason.trim().length > 240) throw new RuleError('invalid_input');
    checkDb(await db.rpc('admin_refund_order', {
      p_admin_id: req.user.id,
      p_order_id: id,
      p_reason: reason.trim(),
    }));
    res.json({ ok: true, note: 'external_refund_required' });
  }));

  app.patch('/api/admin/orders/:id', requireAdmin, handle(async (req, res) => {
    await shop.updateOrder(db, Number(req.params.id), req.body?.status, req.user.id);
    res.json({ ok: true });
  }));

  app.patch('/api/orders/:id', requireUser, handle(async (req, res) => {
    const order = checkDb(await db.from('orders').select('*')
      .eq('id', Number(req.params.id)).eq('user_id', req.user.id).maybeSingle());
    if (!order || order.payment_status !== 'pending') throw new RuleError('invalid_transition');
    if (req.body?.cancel === true) {
      await shop.updateOrder(db, order.id, 'cancelled');
    } else {
      const reference = req.body?.reference;
      if (typeof reference !== 'string' || !reference.trim() || reference.length > 100) throw new RuleError('invalid_input');
      checkDb(await db.from('orders').update({ payment_ref: reference.trim().toUpperCase() }).eq('id', order.id));
    }
    res.json({ ok: true });
  }));

  app.get('/api/admin/product-rules', requireAdmin, handle(async (req, res) => {
    res.json({ rules: checkDb(await db.from('product_rules').select('*')) });
  }));

  app.put('/api/admin/product-rules/:id', requireAdmin, handle(async (req, res) => {
    const productId = Number(req.params.id);
    const body = req.body || {};
    if (!Number.isInteger(productId) || !checkDb(await db.from('products').select('id').eq('id', productId).maybeSingle())) {
      throw new RuleError('invalid_input');
    }
    for (const [key, max] of [['required', 100], ['rewardUnits', 50]]) {
      if (body[key] != null && (!Number.isInteger(body[key]) || body[key] < 1 || body[key] > max)) {
        throw new RuleError('invalid_input');
      }
    }
    for (const key of ['enabled', 'ownCounts']) if (body[key] != null && typeof body[key] !== 'boolean') throw new RuleError('invalid_input');
    const row = {
      product_id: productId,
      required: body.required ?? null,
      reward_units: body.rewardUnits ?? null,
      enabled: body.enabled == null ? null : Number(body.enabled),
      own_counts: body.ownCounts == null ? null : Number(body.ownCounts),
    };
    checkDb(await db.from('product_rules').upsert(row, { onConflict: 'product_id' }));
    await audit(req.user.id, 'product_rules', { id: productId, ...body });
    res.json({ ok: true });
  }));

  app.post('/api/admin/products', requireAdmin, handle(async (req, res) => {
    const body = req.body || {};
    const name = String(body.name || '').trim();
    const label = String(body.label || '').trim();
    const description = String(body.description || '');
    const imageUrl = String(body.imageUrl || '').trim();
    if (!name || name.length > 100 || description.length > 2000 || !label || label.length > 100 ||
        !Number.isInteger(body.priceKes) || body.priceKes < 1 || !Number.isInteger(body.stock) ||
        body.stock < 0 || !validCategory(body.category) ||
        imageUrl.length > 1000 || (imageUrl && !/^https:\/\//i.test(imageUrl))) throw new RuleError('invalid_input');
    const productId = checkDb(await db.rpc('create_product', {
      p_admin_id: req.user.id,
      p_product: { ...body, name, label, description, imageUrl },
    }));
    res.status(201).json({ id: productId });
  }));

  app.post('/api/admin/products/:id/variants', requireAdmin, handle(async (req, res) => {
    const body = req.body || {};
    const productId = Number(req.params.id);
    const label = String(body.label || '').trim();
    const imageUrl=body.imageUrl||'';
    if(typeof imageUrl!=='string'||imageUrl.length>2000||(imageUrl&&!/^https:\/\//i.test(imageUrl))||['labelSw','labelZh'].some(k=>body[k]!=null&&(typeof body[k]!=='string'||body[k].length>100)))throw new RuleError('invalid_input');
    if(body.groupName!==undefined&&(typeof body.groupName!=='string'||body.groupName.length>200))throw new RuleError('invalid_input');
    if (!label || label.length > 100 || !Number.isInteger(body.priceKes) || body.priceKes < 1 ||
        !Number.isInteger(body.stock) || body.stock < 0 ||
        !checkDb(await db.from('products').select('id').eq('id', productId).maybeSingle())) {
      throw new RuleError('invalid_input');
    }
    checkDb(await db.from('variants').insert({
      product_id: productId,
      group_name: (body.groupName||'').trim(),
      image_url: imageUrl,
      label_en: label,
      label_sw: body.labelSw || label,
      label_zh: body.labelZh || label,
      price_kes: body.priceKes,
      stock: body.stock,
    }));
    await audit(req.user.id, 'variant_create', { id: productId, label });
    res.status(201).json({ ok: true });
  }));

  app.put('/api/admin/products/:id/variants/:variantId/image', requireAdmin, handle(async (req, res) => {
    const productId = Number(req.params.id);
    const variantId = Number(req.params.variantId);
    const type = String(req.headers['content-type'] || '').split(';')[0].toLowerCase();
    const extensions = { 'image/png': '.png', 'image/jpeg': '.jpg', 'image/webp': '.webp' };
    const image = req.body;
    if (!Number.isInteger(productId) || !Number.isInteger(variantId) || !extensions[type] ||
        !Buffer.isBuffer(image) || image.length < 16 || image.length > 4 * 1024 * 1024) {
      throw new RuleError('invalid_image');
    }
    const png = type === 'image/png' && image.subarray(0, 8).equals(Buffer.from([137,80,78,71,13,10,26,10])) && image.toString('ascii', 12, 16) === 'IHDR';
    const jpeg = type === 'image/jpeg' && image[0] === 0xff && image[1] === 0xd8 && image[2] === 0xff;
    const webp = type === 'image/webp' && image.toString('ascii', 0, 4) === 'RIFF' && image.toString('ascii', 8, 12) === 'WEBP';
    if (!png && !jpeg && !webp) throw new RuleError('invalid_image');
    const variant = checkDb(await db.from('variants').select('image_url')
      .eq('id', variantId).eq('product_id', productId).maybeSingle());
    if (!variant) throw new RuleError('not_found');
    const imageUrl = await storage.saveProductImage(db, { image, contentType: type, extension: extensions[type] });
    try {
      const updated = checkDb(await db.from('variants').update({ image_url: imageUrl })
        .eq('id', variantId).eq('product_id', productId).select('id').maybeSingle());
      if (!updated) throw new RuleError('not_found');
      await audit(req.user.id, 'variant_image_update', { productId, variantId, imageUrl });
    } catch (error) {
      try { await storage.removeProductImage(db, imageUrl); }
      catch (cleanupError) { console.error('Unable to remove unreferenced variant image', cleanupError); }
      throw error;
    }
    if (variant.image_url && variant.image_url !== imageUrl) {
      try { await storage.removeProductImage(db, variant.image_url); }
      catch (error) { console.error('Unable to remove replaced variant image', error); }
    }
    res.json({ imageUrl });
  }));

  app.delete('/api/admin/products/:id/variants/:variantId', requireAdmin, handle(async (req, res) => {
    const productId = Number(req.params.id);
    const variantId = Number(req.params.variantId);
    if (!Number.isInteger(productId) || !Number.isInteger(variantId)) throw new RuleError('invalid_input');
    const imageUrl = checkDb(await db.rpc('admin_delete_variant', {
      p_admin_id: req.user.id,
      p_product_id: productId,
      p_variant_id: variantId,
    }));
    try { await storage.removeProductImage(db, imageUrl); }
    catch (error) { console.error('Unable to remove deleted variant image', error); }
    res.json({ ok: true });
  }));

  app.get('/api/admin/audit', requireAdmin, handle(async (req, res) => {
    const [events, rewards] = await Promise.all([
      db.from('admin_audit').select('*').order('id', { ascending: false }).limit(200),
      db.from('reward_audit').select('*').order('id', { ascending: false }).limit(200),
    ]);
    res.json({ events: checkDb(events), rewards: checkDb(rewards) });
  }));

  app.use('/api', (req, res) => res.status(404).json({ error: 'not_found' }));
  app.use((req, res, next) => (req.method === 'GET'
    ? res.sendFile(path.join(__dirname, '..', 'public', 'index.html'))
    : next()));
  return { app, db };
}

module.exports = { createApp };

if (require.main === module) {
  const port = process.env.PORT || 3000;
  createApp().then(({ app }) => {
    app.listen(port, () => console.log(`Sokogo running on http://localhost:${port}`));
  }).catch(error => {
    console.error('Sokogo startup failed', error);
    process.exitCode = 1;
  });
}

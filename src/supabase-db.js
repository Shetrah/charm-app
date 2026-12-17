const crypto = require('node:crypto');
const { createClient } = require('@supabase/supabase-js');

const DEFAULT_SETTINGS = {
  required: 3,
  reward_units: 1,
  max_rewards: 3,
  own_counts: 1,
  enabled: 1,
  mixed: 0,
  payment_instructions: '',
};

function open() {
  const url = process.env.SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  const anonKey = process.env.SUPABASE_ANON_KEY;
  if (!url || !serviceKey || !anonKey) {
    throw new Error('SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY and SUPABASE_ANON_KEY are required. Set them in .env or Vercel.');
  }
  try {
    new URL(url);
  } catch {
    throw new Error('SUPABASE_URL must be the project URL from Supabase Settings > API.');
  }
  return createClient(url, serviceKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
}

function openAuth() {
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_ANON_KEY;
  if (!url || !key) throw new Error('SUPABASE_URL and SUPABASE_ANON_KEY are required for Supabase Auth.');
  return createClient(url, key, {
    auth: { autoRefreshToken: false, persistSession: false, detectSessionInUrl: false },
  });
}

async function initialize(db) {
  const { error: schemaError } = await db.from('users').select('auth_user_id').limit(0);
  if (schemaError) {
    throw new Error(`Supabase schema is unavailable: ${schemaError.message}. Run all SQL files in supabase/migrations in order.`);
  }
  const { error } = await db.rpc('bootstrap_app', {
    p_admin_email: null,
    p_password_hash: null,
    p_referral_code: null,
  });
  if (error) throw new Error(`Supabase bootstrap failed: ${error.message}. Confirm all SQL migrations have been applied.`);
}

function throwIfError(result) {
  if (!result.error) return result.data;
  const error = new Error(result.error.message || 'Supabase request failed');
  error.code = result.error.code;
  error.details = result.error.details;
  throw error;
}

async function getSettings(db) {
  const rows = throwIfError(await db.from('settings').select('key,value'));
  const values = Object.assign({}, DEFAULT_SETTINGS, Object.fromEntries(rows.map(row => [row.key, row.value])));
  return {
    required: Number(values.required),
    rewardUnits: Number(values.reward_units),
    maxRewards: Number(values.max_rewards),
    ownCounts: values.own_counts === '1' || values.own_counts === 1,
    enabled: values.enabled === '1' || values.enabled === 1,
    mixed: values.mixed === '1' || values.mixed === 1,
    paymentInstructions: values.payment_instructions,
  };
}

async function productSettings(db, productId) {
  const [settings, ruleResult] = await Promise.all([
    getSettings(db),
    db.from('product_rules').select('*').eq('product_id', productId).maybeSingle(),
  ]);
  const rule = throwIfError(ruleResult);
  if (!rule) return settings;
  return {
    ...settings,
    required: rule.required ?? settings.required,
    rewardUnits: rule.reward_units ?? settings.rewardUnits,
    enabled: settings.enabled && rule.enabled !== 0,
    ownCounts: settings.ownCounts && rule.own_counts !== 0,
  };
}

async function newReferralCode(db, name) {
  const base = (name.replace(/[^a-z]/gi, '').slice(0, 3) || 'CH').toUpperCase();
  for (;;) {
    const code = base + crypto.randomBytes(3).toString('hex').toUpperCase().slice(0, 4);
    const result = await db.from('users').select('id').eq('referral_code', code).maybeSingle();
    if (!throwIfError(result)) return code;
  }
}

module.exports = { DEFAULT_SETTINGS, getSettings, initialize, newReferralCode, open, openAuth, productSettings, throwIfError };

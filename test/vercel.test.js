const { test } = require('node:test');
const assert = require('node:assert/strict');
const { rewriteRequest, initializationErrorCode } = require('../api');

test('Vercel rewrite preserves the API route and unrelated query parameters', () => {
  const req = { url: '/api/index?route=products&lang=sw' };
  rewriteRequest(req);
  assert.equal(req.url, '/api/products?lang=sw');
});

test('Vercel rewrite leaves requests without a route parameter unchanged', () => {
  const req = { url: '/api/index?lang=sw' };
  rewriteRequest(req);
  assert.equal(req.url, '/api/index?lang=sw');
});

test('Vercel initialization reports missing Supabase environment configuration safely', () => {
  const code = initializationErrorCode(new Error('SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY and SUPABASE_ANON_KEY are required'));
  assert.equal(code, 'supabase_env_missing');
});

test('Vercel initialization identifies a missing database migration without exposing DB details', () => {
  const code = initializationErrorCode(new Error('Supabase schema is unavailable: column users.auth_user_id does not exist'));
  assert.equal(code, 'supabase_migrations_required');
});

test('Vercel initialization uses a safe fallback diagnostic for other startup errors', () => {
  assert.equal(initializationErrorCode(new Error('private database detail')), 'supabase_unavailable');
});

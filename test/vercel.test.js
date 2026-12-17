const { test } = require('node:test');
const assert = require('node:assert/strict');
const { rewriteRequest } = require('../api');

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

process.env.NODE_ENV = 'test';
process.env.DB_FILE = ':memory:';
process.env.ADMIN_EMAIL = 'admin@vercel.test';
process.env.ADMIN_PASSWORD = 'vercel-test-password';
delete process.env.DATABASE_URL;

const http = require('node:http');
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const handler = require('../api');

let server;
let base;

before(async () => {
  server = http.createServer((req, res) => handler(req, res));
  server.listen(0);
  await new Promise(resolve => server.once('listening', resolve));
  base = `http://127.0.0.1:${server.address().port}`;
});

after(async () => {
  await new Promise(resolve => server.close(resolve));
});

test('Vercel rewrite preserves the API route and query parameters', async () => {
  const response = await fetch(`${base}/api/index?route=products&lang=sw`);
  const data = await response.json();
  assert.equal(response.status, 200);
  assert.equal(data.products.length, 8);
  assert.equal(data.products[0].name, 'Gel ya Kuoga');
});

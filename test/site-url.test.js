const { test } = require('node:test');
const assert = require('node:assert/strict');
const { publicSiteUrl } = require('../src/site-url');
test('public referral links ignore stale localhost configuration on a deployed host', () => {
 assert.equal(publicSiteUrl({headers:{host:'shop.example'}},{SITE_URL:'http://localhost:3000',NODE_ENV:'production'}),'https://shop.example');
});
test('canonical public origin is preserved and normalized', () => {
 assert.equal(publicSiteUrl({headers:{host:'preview.example'}},{SITE_URL:'https://charm.example/shop/'}),'https://charm.example');
});
test('production refuses localhost-only links; development supports local testing', () => {
 assert.throws(()=>publicSiteUrl({headers:{host:'localhost:3000'}},{NODE_ENV:'production'}));
 assert.equal(publicSiteUrl({headers:{host:'localhost:3000'}},{}),'http://localhost:3000');
});

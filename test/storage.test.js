const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { saveProductImage, removeProductImage } = require('../src/storage');

test('test-mode uploads stay local even when Supabase credentials are present', async () => {
  const previous = {
    url: process.env.SUPABASE_URL,
    key: process.env.SUPABASE_SERVICE_ROLE_KEY,
    nodeEnv: process.env.NODE_ENV,
    fetch: global.fetch,
  };
  const uploadsDir = path.join(os.tmpdir(), `charm-test-upload-${process.pid}-${Date.now()}`);
  process.env.SUPABASE_URL = 'https://charm-test.supabase.co';
  process.env.SUPABASE_SERVICE_ROLE_KEY = 'test-only-service-key';
  process.env.NODE_ENV = 'test';
  global.fetch = async () => { throw new Error('test uploads must not call Supabase'); };
  let imageUrl;
  try {
    imageUrl = await saveProductImage({
      image: Buffer.from('local test image'),
      contentType: 'image/png',
      extension: '.png',
      uploadsDir,
    });
    assert.match(imageUrl, /^\/uploads\/[a-f0-9]{32}\.png$/);
    assert.equal(fs.existsSync(path.join(uploadsDir, path.basename(imageUrl))), true);
    await removeProductImage(imageUrl, uploadsDir);
    assert.equal(fs.existsSync(path.join(uploadsDir, path.basename(imageUrl))), false);
  } finally {
    if (imageUrl) await removeProductImage(imageUrl, uploadsDir);
    if (fs.existsSync(uploadsDir)) fs.rmdirSync(uploadsDir);
    if (previous.url === undefined) delete process.env.SUPABASE_URL;
    else process.env.SUPABASE_URL = previous.url;
    if (previous.key === undefined) delete process.env.SUPABASE_SERVICE_ROLE_KEY;
    else process.env.SUPABASE_SERVICE_ROLE_KEY = previous.key;
    if (previous.nodeEnv === undefined) delete process.env.NODE_ENV;
    else process.env.NODE_ENV = previous.nodeEnv;
    global.fetch = previous.fetch;
  }
});

test('production product images upload to and delete from Supabase Storage', async () => {
  const previous = {
    url: process.env.SUPABASE_URL,
    key: process.env.SUPABASE_SERVICE_ROLE_KEY,
    nodeEnv: process.env.NODE_ENV,
    fetch: global.fetch,
  };
  const requests = [];
  process.env.SUPABASE_URL = 'https://charm-test.supabase.co';
  process.env.SUPABASE_SERVICE_ROLE_KEY = 'test-only-service-key';
  process.env.NODE_ENV = 'production';
  global.fetch = async (url, options) => {
    requests.push({ url, options });
    return { ok: true, status: 200 };
  };

  try {
    const imageUrl = await saveProductImage({
      image: Buffer.from('test-image'),
      contentType: 'image/png',
      extension: '.png',
      uploadsDir: 'unused',
    });
    assert.match(imageUrl, /^https:\/\/charm-test\.supabase\.co\/storage\/v1\/object\/public\/product-images\/[a-f0-9]{32}\.png$/);
    await removeProductImage(imageUrl, 'unused');
    assert.equal(requests[0].options.method, 'POST');
    assert.equal(requests[0].options.headers.apikey, 'test-only-service-key');
    assert.equal(requests[1].options.method, 'DELETE');
    assert.equal(requests[1].url, 'https://charm-test.supabase.co/storage/v1/object/product-images');
    assert.match(requests[1].options.body, /"prefixes":\["[a-f0-9]{32}\.png"\]/);
  } finally {
    if (previous.url === undefined) delete process.env.SUPABASE_URL;
    else process.env.SUPABASE_URL = previous.url;
    if (previous.key === undefined) delete process.env.SUPABASE_SERVICE_ROLE_KEY;
    else process.env.SUPABASE_SERVICE_ROLE_KEY = previous.key;
    if (previous.nodeEnv === undefined) delete process.env.NODE_ENV;
    else process.env.NODE_ENV = previous.nodeEnv;
    global.fetch = previous.fetch;
  }
});

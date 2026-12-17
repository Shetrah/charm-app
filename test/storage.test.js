const { test } = require('node:test');
const assert = require('node:assert/strict');
const { saveProductImage, removeProductImage } = require('../src/storage');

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

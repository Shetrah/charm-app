const { test } = require('node:test');
const assert = require('node:assert/strict');
const { removeProductImage, saveProductImage } = require('../src/supabase-storage');

test('Supabase SDK uploads images and only removes valid Charm bucket objects', async () => {
  const uploaded = [];
  const removed = [];
  const db = {
    storage: {
      async getBucket(bucket) {
        assert.equal(bucket, 'product-images');
        return { data: { public: true }, error: null };
      },
      from(bucket) {
        assert.equal(bucket, 'product-images');
        return {
          async upload(name, image, options) {
            uploaded.push({ name, image, options });
            return { error: null };
          },
          getPublicUrl(name) {
            return { data: { publicUrl: `https://example.supabase.co/storage/v1/object/public/product-images/${name}` } };
          },
          async remove(names) {
            removed.push(names);
            return { error: null };
          },
        };
      },
    },
  };
  const image = Buffer.from('image bytes');
  const url = await saveProductImage(db, { image, contentType: 'image/png', extension: '.png' });
  assert.match(url, /^https:\/\/example\.supabase\.co\/storage\/v1\/object\/public\/product-images\/[a-f0-9]{32}\.png$/);
  assert.deepEqual(uploaded[0].image, image);
  assert.equal(uploaded[0].options.contentType, 'image/png');

  await removeProductImage(db, url);
  await removeProductImage(db, 'https://other.example/image.png');
  await removeProductImage(db, 'https://example.supabase.co/storage/v1/object/public/product-images/not-owned.png');
  assert.deepEqual(removed, [[uploaded[0].name]]);
});

test('Supabase Storage errors are surfaced to callers', async () => {
  const db = {
    storage: {
      getBucket: async () => ({ data: { public: true }, error: null }),
      from: () => ({ upload: async () => ({ error: { message: 'upload rejected' } }) }),
    },
  };
  await assert.rejects(saveProductImage(db, {
    image: Buffer.from('x'),
    contentType: 'image/png',
    extension: '.png',
  }), error => error.code === 'image_upload_failed');
});

test('creates the public product image bucket when it is missing', async () => {
  const created = [];
  let exists = false;
  const db = {
    storage: {
      async getBucket() {
        return exists
          ? { data: { public: true }, error: null }
          : { data: null, error: { statusCode: 404, message: 'Bucket not found' } };
      },
      async createBucket(bucket, options) {
        created.push({ bucket, options });
        exists = true;
        return { error: null };
      },
      from: () => ({
        upload: async () => ({ error: null }),
        getPublicUrl: name => ({ data: { publicUrl: `https://example.supabase.co/${name}` } }),
      }),
    },
  };

  await saveProductImage(db, {
    image: Buffer.from('image bytes'),
    contentType: 'image/png',
    extension: '.png',
  });
  assert.equal(created.length, 1);
  assert.equal(created[0].bucket, 'product-images');
  assert.equal(created[0].options.public, true);
  assert.deepEqual(created[0].options.allowedMimeTypes, ['image/png', 'image/jpeg', 'image/webp']);
});

test('refuses to upload to a private product image bucket', async () => {
  const db = { storage: { getBucket: async () => ({ data: { public: false }, error: null }) } };
  await assert.rejects(saveProductImage(db, {
    image: Buffer.from('image bytes'),
    contentType: 'image/png',
    extension: '.png',
  }), error => error.code === 'image_storage_unavailable');
});

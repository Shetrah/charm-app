const { test } = require('node:test');
const assert = require('node:assert/strict');
const { removeProductImage, saveProductImage } = require('../src/supabase-storage');

test('Supabase SDK uploads images and only removes valid Charm bucket objects', async () => {
  const uploaded = [];
  const removed = [];
  const db = {
    storage: {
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
  const db = { storage: { from: () => ({ upload: async () => ({ error: { message: 'bucket missing' } }) }) } };
  await assert.rejects(
    saveProductImage(db, { image: Buffer.from('x'), contentType: 'image/png', extension: '.png' }),
    /Supabase Storage upload failed: bucket missing/,
  );
});

const { test } = require('node:test');
const assert = require('node:assert/strict');
const { listProducts } = require('../src/supabase-shop');

test('admin product listings include editable names and descriptions in all supported languages', async () => {
  const rows = {
    products: [{
      id: 8,
      slug: 'cleaner',
      category: 'household',
      active: 1,
      image_url: '',
      name_en: 'Cleaner',
      name_sw: 'Kisafishaji',
      name_zh: '清洁剂',
      desc_en: 'English details',
      desc_sw: 'Maelezo ya Kiswahili',
      desc_zh: '中文说明',
    }],
    variants: [{
      id: 13,
      product_id: 8,
      label_en: 'Bottle',
      label_sw: 'Chupa',
      label_zh: '瓶装',
      price_kes: 400,
      stock: 5,
      image_url: 'https://images.example.test/bottle.webp',
    }],
    promotions: [],
  };
  const db = {
    from(table) {
      const query = {
        select() { return this; },
        order() { return this; },
        eq() { return this; },
        then(resolve, reject) {
          return Promise.resolve({ data: rows[table], error: null }).then(resolve, reject);
        },
      };
      return query;
    },
  };

  const [adminProduct] = await listProducts(db, 'sw', { includeInactive: true });
  assert.equal(adminProduct.name, 'Kisafishaji');
  assert.deepEqual(adminProduct.names, { en: 'Cleaner', sw: 'Kisafishaji', zh: '清洁剂' });
  assert.deepEqual(adminProduct.descriptions, {
    en: 'English details',
    sw: 'Maelezo ya Kiswahili',
    zh: '中文说明',
  });
  assert.equal(adminProduct.variants[0].imageUrl, 'https://images.example.test/bottle.webp');
});

test('deleted variants keep the order-time localized label in order history', async () => {
  const rows = {
    order_items: [{
      product_id: 8,
      variant_id: null,
      variant_reference: 42,
      fragrance_snapshot: 'Lemon',
      image_snapshot: 'https://images.example.test/lemon-5l.webp',
      product_name_sw: 'Jina la wakati wa agizo',
      variant_label_en: 'Large bottle',
      variant_label_sw: 'Chupa kubwa',
      variant_label_zh: '大瓶',
      qty: 2,
      unit_price_kes: 800,
      is_free: 0,
    }],
    products: [{ id: 8, name_en: 'Cleaner', name_sw: 'Kisafishaji', name_zh: '清洁剂' }],
  };
  const db = {
    from(table) {
      const query = {
        select() { return this; },
        eq() { return this; },
        in() { return this; },
        then(resolve, reject) {
          return Promise.resolve({ data: rows[table] || [], error: null }).then(resolve, reject);
        },
      };
      return query;
    },
  };

  const { itemsOf } = require('../src/supabase-shop');
  const [item] = await itemsOf(db, 3, 'sw');
  assert.equal(item.variantLabel, 'Chupa kubwa');
  assert.equal(item.productName, 'Jina la wakati wa agizo');
  assert.equal(item.fragrance, 'Lemon');
  assert.equal(item.imageUrl, 'https://images.example.test/lemon-5l.webp');
  assert.equal(item.variantId, 42);
});

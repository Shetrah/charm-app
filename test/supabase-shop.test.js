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
});

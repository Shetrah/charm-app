const Database = require('./sqlite');
const crypto = require('crypto');
const { hashPassword } = require('./auth');

async function open(file) {
  if (process.env.NODE_ENV !== 'test') {
    throw new Error('The SQLite database adapter is test-only; configure Supabase for application runtime.');
  }
  file = file || ':memory:';
  const fs = require('fs');
  if (file !== ':memory:') fs.mkdirSync(path.dirname(file), { recursive: true });
  const db = new Database(file);
  db.pragma('journal_mode = WAL');
  db.pragma('foreign_keys = ON');
  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      email TEXT UNIQUE NOT NULL,
      phone TEXT,
      password_hash TEXT NOT NULL,
      role TEXT NOT NULL DEFAULT 'customer',
      lang TEXT NOT NULL DEFAULT 'en',
      referral_code TEXT UNIQUE NOT NULL,
      referred_by INTEGER REFERENCES users(id),
      rewards_claimed INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
    CREATE TABLE IF NOT EXISTS sessions (
      token_hash TEXT PRIMARY KEY,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      expires_at INTEGER NOT NULL
    );
    CREATE TABLE IF NOT EXISTS products (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      slug TEXT UNIQUE NOT NULL,
      category TEXT NOT NULL,
      active INTEGER NOT NULL DEFAULT 1,
      name_en TEXT NOT NULL, name_sw TEXT NOT NULL, name_zh TEXT NOT NULL,
      desc_en TEXT NOT NULL, desc_sw TEXT NOT NULL, desc_zh TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS variants (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      product_id INTEGER NOT NULL REFERENCES products(id) ON DELETE CASCADE,
      label_en TEXT NOT NULL, label_sw TEXT NOT NULL, label_zh TEXT NOT NULL,
      price_kes INTEGER NOT NULL CHECK (price_kes >= 0),
      stock INTEGER NOT NULL DEFAULT 0 CHECK (stock >= 0),
      image_url TEXT NOT NULL DEFAULT ''
    );
    CREATE TABLE IF NOT EXISTS promotions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      product_id INTEGER NOT NULL REFERENCES products(id) ON DELETE CASCADE,
      pct INTEGER NOT NULL CHECK (pct BETWEEN 1 AND 90),
      active INTEGER NOT NULL DEFAULT 1
    );
    CREATE TABLE IF NOT EXISTS settings (key TEXT PRIMARY KEY, value TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS orders (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL REFERENCES users(id),
      total_kes INTEGER NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
    CREATE TABLE IF NOT EXISTS order_items (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      order_id INTEGER NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
      product_id INTEGER NOT NULL REFERENCES products(id),
      variant_id INTEGER REFERENCES variants(id) ON DELETE SET NULL,
      variant_label_en TEXT NOT NULL DEFAULT '',
      variant_label_sw TEXT NOT NULL DEFAULT '',
      variant_label_zh TEXT NOT NULL DEFAULT '',
      qty INTEGER NOT NULL CHECK (qty > 0),
      unit_price_kes INTEGER NOT NULL,
      is_free INTEGER NOT NULL DEFAULT 0
    );
    -- Progress toward a reward, per user and product.
    CREATE TABLE IF NOT EXISTS progress (
      user_id INTEGER NOT NULL REFERENCES users(id),
      product_id INTEGER NOT NULL REFERENCES products(id),
      count INTEGER NOT NULL DEFAULT 0,
      PRIMARY KEY (user_id, product_id)
    );
    -- Ensures a referred person counts only once per product for their referrer.
    CREATE TABLE IF NOT EXISTS referral_credits (
      referrer_id INTEGER NOT NULL REFERENCES users(id),
      referred_id INTEGER NOT NULL REFERENCES users(id),
      product_id INTEGER NOT NULL REFERENCES products(id),
      PRIMARY KEY (referrer_id, referred_id, product_id)
    );
    CREATE TABLE IF NOT EXISTS invites (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      referrer_id INTEGER NOT NULL REFERENCES users(id),
      email TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
  `);
  // Additive upgrades; existing orders and inventory are retained.
  const add = async (table, column, spec) => {
    if (!(await db.prepare(`PRAGMA table_info(${table})`).all()).some(x => x.name === column)) {
      db.exec(`ALTER TABLE ${table} ADD COLUMN ${column} ${spec}`); return true;
    }
    return false;
  };
  await db.transaction(async () => {
    await add('orders','payment_status',"TEXT NOT NULL DEFAULT 'legacy'");
    await add('orders','status',"TEXT NOT NULL DEFAULT 'confirmed'");
    await add('orders','delivery',"TEXT NOT NULL DEFAULT ''");
    await add('orders','payment_ref','TEXT');
    await add('orders','request_key','TEXT');
    await add('orders','confirmed_by','INTEGER');
    await add('orders','confirmed_at','TEXT');
    await add('orders','delivery_kes','INTEGER NOT NULL DEFAULT 0');
    await add('orders','discount_kes','INTEGER NOT NULL DEFAULT 0');
    await add('orders','fulfillment_type',"TEXT NOT NULL DEFAULT 'delivery'");
    await add('orders','pickup_location_id','INTEGER');
    await add('orders','pickup_location_name',"TEXT NOT NULL DEFAULT ''");
    await add('orders','pickup_location_address',"TEXT NOT NULL DEFAULT ''");
    await add('orders','delivery_phone',"TEXT NOT NULL DEFAULT ''");
    await add('orders','delivery_town',"TEXT NOT NULL DEFAULT ''");
    await add('orders','delivery_address',"TEXT NOT NULL DEFAULT ''");
    await add('orders','delivery_instructions',"TEXT NOT NULL DEFAULT ''");
    await add('users','loyalty_suspended','INTEGER NOT NULL DEFAULT 0');
    await add('products','image_url',"TEXT NOT NULL DEFAULT ''");
    await add('variants','image_url',"TEXT NOT NULL DEFAULT ''");
    await add('order_items','variant_label_en',"TEXT NOT NULL DEFAULT ''");
    await add('order_items','variant_label_sw',"TEXT NOT NULL DEFAULT ''");
    await add('order_items','variant_label_zh',"TEXT NOT NULL DEFAULT ''");
    await add('promotions','starts_at','TEXT'); await add('promotions','ends_at','TEXT');
    const fresh = await add('progress','own_count','INTEGER NOT NULL DEFAULT 0');
    await add('progress','ref_count','INTEGER NOT NULL DEFAULT 0');
    if (fresh) db.exec(`CREATE TABLE IF NOT EXISTS legacy_progress AS SELECT * FROM progress WHERE count>0; CREATE TABLE IF NOT EXISTS legacy_referral_credits AS SELECT * FROM referral_credits; DELETE FROM referral_credits; UPDATE progress SET count=0,own_count=0,ref_count=0;`);
    db.exec(`CREATE UNIQUE INDEX IF NOT EXISTS order_request_key ON orders(user_id,request_key) WHERE request_key IS NOT NULL;
      CREATE UNIQUE INDEX IF NOT EXISTS confirmed_payment_ref ON orders(payment_ref) WHERE payment_status='paid' AND payment_ref IS NOT NULL;
      CREATE TABLE IF NOT EXISTS product_rules (product_id INTEGER PRIMARY KEY REFERENCES products(id), required INTEGER, reward_units INTEGER, enabled INTEGER, own_counts INTEGER);
      CREATE TABLE IF NOT EXISTS reward_audit (id INTEGER PRIMARY KEY, user_id INTEGER NOT NULL, product_id INTEGER NOT NULL, order_id INTEGER NOT NULL REFERENCES orders(id), kind TEXT NOT NULL, units INTEGER NOT NULL, created_at TEXT DEFAULT (datetime('now')));
      CREATE TABLE IF NOT EXISTS admin_audit (id INTEGER PRIMARY KEY, admin_id INTEGER NOT NULL, action TEXT NOT NULL, details TEXT NOT NULL, created_at TEXT DEFAULT (datetime('now')));`);
    db.exec(`
      CREATE TABLE IF NOT EXISTS loyalty_configuration (
        singleton INTEGER PRIMARY KEY CHECK (singleton = 1),
        enabled INTEGER NOT NULL DEFAULT 0,
        earn_spend_kes INTEGER NOT NULL DEFAULT 100,
        earn_points INTEGER NOT NULL DEFAULT 0,
        purchase_bonus_points INTEGER NOT NULL DEFAULT 0,
        registration_points INTEGER NOT NULL DEFAULT 0,
        first_purchase_points INTEGER NOT NULL DEFAULT 0,
        referrer_points INTEGER NOT NULL DEFAULT 0,
        referred_points INTEGER NOT NULL DEFAULT 0,
        referral_qualification TEXT NOT NULL DEFAULT 'first_purchase',
        purchase_qualification TEXT NOT NULL DEFAULT 'payment',
        referral_min_order_kes INTEGER NOT NULL DEFAULT 0,
        referral_max_per_customer INTEGER NOT NULL DEFAULT 0,
        referral_valid_days INTEGER NOT NULL DEFAULT 0,
        points_expire_days INTEGER NOT NULL DEFAULT 0,
        max_redemptions_per_user INTEGER NOT NULL DEFAULT 0,
        delivery_fee_kes INTEGER NOT NULL DEFAULT 0
      );
      INSERT OR IGNORE INTO loyalty_configuration(singleton) VALUES(1);
      CREATE TABLE IF NOT EXISTS loyalty_rules (
        id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT NOT NULL, event_type TEXT NOT NULL,
        product_id INTEGER REFERENCES products(id) ON DELETE CASCADE, category TEXT,
        points INTEGER NOT NULL DEFAULT 0, multiplier REAL NOT NULL DEFAULT 1,
        min_order_kes INTEGER NOT NULL DEFAULT 0, starts_at TEXT, ends_at TEXT,
        active INTEGER NOT NULL DEFAULT 1, created_at TEXT NOT NULL DEFAULT (datetime('now'))
      );
      CREATE TABLE IF NOT EXISTS loyalty_campaigns (
        id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT NOT NULL,
        product_id INTEGER REFERENCES products(id) ON DELETE CASCADE, category TEXT,
        bonus_points INTEGER NOT NULL DEFAULT 0, multiplier REAL NOT NULL DEFAULT 1,
        starts_at TEXT, ends_at TEXT, active INTEGER NOT NULL DEFAULT 1,
        created_at TEXT NOT NULL DEFAULT (datetime('now'))
      );
      CREATE TABLE IF NOT EXISTS loyalty_ledger (
        id INTEGER PRIMARY KEY AUTOINCREMENT, user_id INTEGER NOT NULL REFERENCES users(id),
        points_delta INTEGER NOT NULL CHECK (points_delta <> 0), entry_type TEXT NOT NULL,
        status TEXT NOT NULL DEFAULT 'posted', description TEXT NOT NULL DEFAULT '',
        order_id INTEGER REFERENCES orders(id) ON DELETE SET NULL,
        related_user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
        expires_at TEXT, idempotency_key TEXT NOT NULL UNIQUE,
        created_at TEXT NOT NULL DEFAULT (datetime('now'))
      );
      CREATE TABLE IF NOT EXISTS loyalty_referrals (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        referrer_id INTEGER NOT NULL REFERENCES users(id),
        referred_id INTEGER NOT NULL UNIQUE REFERENCES users(id),
        status TEXT NOT NULL DEFAULT 'registered', order_id INTEGER REFERENCES orders(id) ON DELETE SET NULL,
        created_at TEXT NOT NULL DEFAULT (datetime('now')), qualified_at TEXT
      );
      CREATE TABLE IF NOT EXISTS loyalty_rewards (
        id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT NOT NULL, description TEXT NOT NULL DEFAULT '',
        reward_type TEXT NOT NULL, points_cost INTEGER NOT NULL, discount_value INTEGER NOT NULL DEFAULT 0,
        product_id INTEGER REFERENCES products(id) ON DELETE RESTRICT,
        inventory_limit INTEGER NOT NULL DEFAULT 0, valid_days INTEGER NOT NULL DEFAULT 30,
        active INTEGER NOT NULL DEFAULT 1, created_at TEXT NOT NULL DEFAULT (datetime('now'))
      );
      CREATE TABLE IF NOT EXISTS loyalty_vouchers (
        id INTEGER PRIMARY KEY AUTOINCREMENT, user_id INTEGER NOT NULL REFERENCES users(id),
        reward_id INTEGER REFERENCES loyalty_rewards(id) ON DELETE SET NULL,
        code TEXT NOT NULL UNIQUE, reward_name TEXT NOT NULL, reward_type TEXT NOT NULL,
        discount_value INTEGER NOT NULL DEFAULT 0,
        product_id INTEGER REFERENCES products(id) ON DELETE RESTRICT,
        variant_id INTEGER REFERENCES variants(id) ON DELETE SET NULL,
        request_key TEXT NOT NULL, status TEXT NOT NULL DEFAULT 'issued',
        order_id INTEGER REFERENCES orders(id) ON DELETE SET NULL,
        issued_at TEXT NOT NULL DEFAULT (datetime('now')), expires_at TEXT NOT NULL,
        UNIQUE(user_id,request_key)
      );
      CREATE TABLE IF NOT EXISTS loyalty_notifications (
        id INTEGER PRIMARY KEY AUTOINCREMENT, user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        kind TEXT NOT NULL, title TEXT NOT NULL, message TEXT NOT NULL,
        read_at TEXT, created_at TEXT NOT NULL DEFAULT (datetime('now'))
      );
      CREATE INDEX IF NOT EXISTS loyalty_ledger_user_time_idx ON loyalty_ledger(user_id,created_at DESC);
      CREATE INDEX IF NOT EXISTS loyalty_vouchers_user_idx ON loyalty_vouchers(user_id,status,expires_at);
      CREATE INDEX IF NOT EXISTS loyalty_referrals_referrer_idx ON loyalty_referrals(referrer_id,created_at DESC);
    `);
  })();
  return db;
}

const DEFAULT_SETTINGS = {
  required: '3',       // successful referral purchases per reward
  reward_units: '1',   // free bottles per reward
  max_rewards: '3',    // 0 = unlimited
  own_counts: '1',     // own purchases count toward progress
  enabled: '1',
  mixed: '0',
  payment_instructions: '',        // program on/off
};

async function getSettings(db) {
  const rows = await db.prepare('SELECT key, value FROM settings').all();
  const map = Object.assign({}, DEFAULT_SETTINGS, Object.fromEntries(rows.map(r => [r.key, r.value])));
  return {
    required: +map.required,
    rewardUnits: +map.reward_units,
    maxRewards: +map.max_rewards,
    ownCounts: map.own_counts === '1',
    enabled: map.enabled === '1',
    mixed: map.mixed === '1',
    paymentInstructions: map.payment_instructions,
  };
}

async function setSettings(db, s) {
  const up = db.prepare('INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value');
  const tx = db.transaction(async () => {
    for (const [field,key,min,max] of [['required','required',1,100],['rewardUnits','reward_units',1,50],['maxRewards','max_rewards',0,1000]]) {
      if (s[field] !== undefined) { if (!Number.isInteger(s[field]) || s[field]<min || s[field]>max) throw Object.assign(new Error('invalid_input'),{code:'invalid_input'}); await up.run(key,String(s[field])); }
    }
    for (const [field,key] of [['ownCounts','own_counts'],['enabled','enabled'],['mixed','mixed']]) {
      if (s[field] !== undefined) { if(typeof s[field] !== 'boolean') throw Object.assign(new Error('invalid_input'),{code:'invalid_input'}); await up.run(key,s[field]?'1':'0'); }
    }
    if (s.paymentInstructions !== undefined) { if(typeof s.paymentInstructions !== 'string' || s.paymentInstructions.length>1000) throw Object.assign(new Error('invalid_input'),{code:'invalid_input'}); await up.run('payment_instructions',s.paymentInstructions.trim()); }
  });
  await tx();
}

async function newReferralCode(db, name) {
  const base = (name.replace(/[^a-z]/gi, '').slice(0, 3) || 'CH').toUpperCase();
  for (;;) {
    const code = base + crypto.randomBytes(3).toString('hex').toUpperCase().slice(0, 4);
    if (!(await db.prepare('SELECT 1 FROM users WHERE referral_code = ?').get(code))) return code;
  }
}

async function seed(db) {
  const products = [
    ['shower-gel', 'personal', 'Shower Gel', 'Gel ya Kuoga', '沐浴露', 'Luxurious, naturally derived shower gel.', 'Gel ya kuoga ya kifahari, yenye viambato asili.', '奢华、天然成分的沐浴露。'],
    ['shampoo', 'personal', 'Shampoo', 'Shampoo', '洗发水', 'Cleanses, strengthens and adds shine.', 'Husafisha, huimarisha na kuongeza mng\'ao.', '清洁、强韧并增添光泽。'],
    ['handwash', 'personal', 'Handwash', 'Sabuni ya Mikono', '洗手液', 'Gentle handwash that moisturises.', 'Sabuni ya mikono laini inayolainisha ngozi.', '温和保湿的洗手液。'],
    ['laundry', 'household', 'Laundry Detergent', 'Sabuni ya Kufulia', '洗衣液', 'Removes tough stains, kind to fabrics.', 'Huondoa madoa magumu, laini kwa nguo.', '去除顽固污渍，对织物温和。'],
    ['dishwash', 'household', 'Dishwashing Liquid', 'Sabuni ya Vyombo', '洗碗液', 'Concentrated formula that cuts grease.', 'Mchanganyiko uliokolezwa unaoondoa mafuta.', '浓缩配方，去油力强。'],
    ['interior', 'automotive', 'Interior Cleaner', 'Kisafishaji cha Ndani ya Gari', '汽车内饰清洁剂', 'Safe on leather, fabric and plastic.', 'Salama kwa ngozi, kitambaa na plastiki.', '适用于皮革、织物和塑料。'],
    ['tire-wax', 'automotive', 'Tire Wax', 'Wax ya Matairi', '轮胎蜡', 'Deep shine with UV protection.', 'Mng\'ao wa kina na kinga dhidi ya UV.', '深层光泽，防紫外线。'],
    ['windshield', 'automotive', 'Windshield Washer Fluid', 'Kimiminika cha Kioo cha Mbele', '挡风玻璃清洗液', 'Removes bugs, grime and road film.', 'Huondoa wadudu, uchafu na vumbi la barabarani.', '去除虫迹、污垢和路面薄膜。'],
  ];
  const insP = db.prepare(`INSERT INTO products (slug, category, name_en, name_sw, name_zh, desc_en, desc_sw, desc_zh)
                           VALUES (?, ?, ?, ?, ?, ?, ?, ?) RETURNING id`);
  const insV = db.prepare(`INSERT INTO variants (product_id, label_en, label_sw, label_zh, price_kes, stock)
                           VALUES (?, ?, ?, ?, ?, ?)`);
  const initialize = db.transaction(async () => {
    const hasProducts = (await db.prepare('SELECT COUNT(*) AS n FROM products').get()).n > 0;
    if (!hasProducts) {
      for (const p of products) {
        const id = (await insP.get(p[0], p[1], p[2], p[3], p[4], p[5], p[6], p[7])).id;
        await insV.run(id, 'Small (500 ml)', 'Ndogo (500 ml)', '小号 (500 ml)', 650, 50);
        await insV.run(id, 'Large (1 L)', 'Kubwa (1 L)', '大号 (1 L)', 1100, 40);
      }
      await setSettings(db, { required: 3, rewardUnits: 1, maxRewards: 3, ownCounts: true, enabled: true });
    }
    if (await db.prepare("SELECT 1 FROM users WHERE role = 'admin'").get()) return;
    const email = (process.env.ADMIN_EMAIL || '').trim().toLowerCase();
    const password = process.env.ADMIN_PASSWORD;
    if (!password || password.length < 12 || !process.env.ADMIN_EMAIL) throw new Error('Set ADMIN_EMAIL and ADMIN_PASSWORD (at least 12 characters) before initial startup');
    await db.prepare(`INSERT INTO users (name, email, password_hash, role, referral_code) VALUES (?, ?, ?, 'admin', ?)`)
      .run('Sokogo Admin', email, hashPassword(password), await newReferralCode(db, 'Admin'));
  });
  await initialize();
}

async function productSettings(db, productId) {
  const s = await getSettings(db), p = await db.prepare('SELECT * FROM product_rules WHERE product_id=?').get(productId);
  if (!p) return s;
  return {...s, required:p.required??s.required, rewardUnits:p.reward_units??s.rewardUnits, enabled:s.enabled && p.enabled!==0, ownCounts:s.ownCounts && p.own_counts!==0};
}
module.exports = { productSettings, open, seed, getSettings, setSettings, newReferralCode, DEFAULT_SETTINGS };

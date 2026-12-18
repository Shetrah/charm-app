CREATE TABLE IF NOT EXISTS schema_migrations (
  version TEXT PRIMARY KEY,
  applied_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS users (
  id BIGSERIAL PRIMARY KEY,
  name TEXT NOT NULL,
  email TEXT NOT NULL UNIQUE,
  phone TEXT,
  password_hash TEXT NOT NULL,
  role TEXT NOT NULL DEFAULT 'customer',
  lang TEXT NOT NULL DEFAULT 'en',
  referral_code TEXT NOT NULL UNIQUE,
  referred_by BIGINT REFERENCES users(id),
  rewards_claimed INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS sessions (
  token_hash TEXT PRIMARY KEY,
  user_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  expires_at BIGINT NOT NULL
);

CREATE TABLE IF NOT EXISTS products (
  id BIGSERIAL PRIMARY KEY,
  slug TEXT NOT NULL UNIQUE,
  category TEXT NOT NULL,
  active INTEGER NOT NULL DEFAULT 1,
  name_en TEXT NOT NULL,
  name_sw TEXT NOT NULL,
  name_zh TEXT NOT NULL,
  desc_en TEXT NOT NULL,
  desc_sw TEXT NOT NULL,
  desc_zh TEXT NOT NULL,
  image_url TEXT NOT NULL DEFAULT ''
);

CREATE TABLE IF NOT EXISTS variants (
  id BIGSERIAL PRIMARY KEY,
  product_id BIGINT NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  label_en TEXT NOT NULL,
  label_sw TEXT NOT NULL,
  label_zh TEXT NOT NULL,
  price_kes INTEGER NOT NULL CHECK (price_kes >= 0),
  stock INTEGER NOT NULL DEFAULT 0 CHECK (stock >= 0),
  image_url TEXT NOT NULL DEFAULT ''
);

CREATE TABLE IF NOT EXISTS promotions (
  id BIGSERIAL PRIMARY KEY,
  product_id BIGINT NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  pct INTEGER NOT NULL CHECK (pct BETWEEN 1 AND 90),
  active INTEGER NOT NULL DEFAULT 1,
  starts_at TIMESTAMPTZ,
  ends_at TIMESTAMPTZ
);

CREATE TABLE IF NOT EXISTS settings (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS orders (
  id BIGSERIAL PRIMARY KEY,
  user_id BIGINT NOT NULL REFERENCES users(id),
  total_kes INTEGER NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  payment_status TEXT NOT NULL DEFAULT 'legacy',
  status TEXT NOT NULL DEFAULT 'confirmed',
  delivery TEXT NOT NULL DEFAULT '',
  payment_ref TEXT,
  request_key TEXT,
  confirmed_by BIGINT REFERENCES users(id),
  confirmed_at TIMESTAMPTZ
);

CREATE TABLE IF NOT EXISTS order_items (
  id BIGSERIAL PRIMARY KEY,
  order_id BIGINT NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  product_id BIGINT NOT NULL REFERENCES products(id),
  variant_id BIGINT REFERENCES variants(id) ON DELETE SET NULL,
  variant_label_en TEXT NOT NULL DEFAULT '',
  variant_label_sw TEXT NOT NULL DEFAULT '',
  variant_label_zh TEXT NOT NULL DEFAULT '',
  qty INTEGER NOT NULL CHECK (qty > 0),
  unit_price_kes INTEGER NOT NULL,
  is_free INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS progress (
  user_id BIGINT NOT NULL REFERENCES users(id),
  product_id BIGINT NOT NULL REFERENCES products(id),
  count INTEGER NOT NULL DEFAULT 0,
  own_count INTEGER NOT NULL DEFAULT 0,
  ref_count INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (user_id, product_id)
);

CREATE TABLE IF NOT EXISTS referral_credits (
  referrer_id BIGINT NOT NULL REFERENCES users(id),
  referred_id BIGINT NOT NULL REFERENCES users(id),
  product_id BIGINT NOT NULL REFERENCES products(id),
  PRIMARY KEY (referrer_id, referred_id, product_id)
);

CREATE TABLE IF NOT EXISTS invites (
  id BIGSERIAL PRIMARY KEY,
  referrer_id BIGINT NOT NULL REFERENCES users(id),
  email TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS product_rules (
  product_id BIGINT PRIMARY KEY REFERENCES products(id),
  required INTEGER,
  reward_units INTEGER,
  enabled INTEGER,
  own_counts INTEGER
);

CREATE TABLE IF NOT EXISTS reward_audit (
  id BIGSERIAL PRIMARY KEY,
  user_id BIGINT NOT NULL REFERENCES users(id),
  product_id BIGINT NOT NULL REFERENCES products(id),
  order_id BIGINT NOT NULL REFERENCES orders(id),
  kind TEXT NOT NULL,
  units INTEGER NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS admin_audit (
  id BIGSERIAL PRIMARY KEY,
  admin_id BIGINT NOT NULL REFERENCES users(id),
  action TEXT NOT NULL,
  details TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE UNIQUE INDEX IF NOT EXISTS order_request_key
  ON orders(user_id, request_key) WHERE request_key IS NOT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS confirmed_payment_ref
  ON orders(payment_ref) WHERE payment_status = 'paid' AND payment_ref IS NOT NULL;
CREATE INDEX IF NOT EXISTS orders_user_id_id_idx ON orders(user_id, id DESC);
CREATE INDEX IF NOT EXISTS variants_product_id_idx ON variants(product_id);

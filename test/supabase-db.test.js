const { test } = require('node:test');
const assert = require('node:assert/strict');
const { initialize } = require('../src/supabase-db');

function fakeDatabase() {
  let bootstrapArgs;
  const query = {
    select() { return this; },
    eq() { return this; },
    async limit() { return { data: [], error: null }; },
  };
  return {
    from(table) {
      assert.equal(table, 'users');
      return query;
    },
    async rpc(name, args) {
      assert.equal(name, 'bootstrap_app');
      bootstrapArgs = args;
      return { error: null };
    },
    get bootstrapArgs() { return bootstrapArgs; },
  };
}

async function withoutAdminCredentials(run) {
  const email = process.env.ADMIN_EMAIL;
  const password = process.env.ADMIN_PASSWORD;
  delete process.env.ADMIN_EMAIL;
  delete process.env.ADMIN_PASSWORD;
  try {
    await run();
  } finally {
    if (email === undefined) delete process.env.ADMIN_EMAIL;
    else process.env.ADMIN_EMAIL = email;
    if (password === undefined) delete process.env.ADMIN_PASSWORD;
    else process.env.ADMIN_PASSWORD = password;
  }
}

test('database initializes without environment-stored admin credentials', async () => {
  await withoutAdminCredentials(async () => {
    const db = fakeDatabase();
    await initialize(db);
    assert.equal(db.bootstrapArgs.p_admin_email, null);
    assert.equal(db.bootstrapArgs.p_password_hash, null);
    assert.equal(db.bootstrapArgs.p_referral_code, null);
  });
});

test('legacy environment admin credentials are not passed to Supabase', async () => {
  const email = process.env.ADMIN_EMAIL;
  const password = process.env.ADMIN_PASSWORD;
  process.env.ADMIN_EMAIL = 'legacy@example.com';
  process.env.ADMIN_PASSWORD = 'not-used-password';
  try {
    const db = fakeDatabase();
    await initialize(db);
    assert.equal(db.bootstrapArgs.p_admin_email, null);
    assert.equal(db.bootstrapArgs.p_password_hash, null);
    assert.equal(db.bootstrapArgs.p_referral_code, null);
  } finally {
    if (email === undefined) delete process.env.ADMIN_EMAIL;
    else process.env.ADMIN_EMAIL = email;
    if (password === undefined) delete process.env.ADMIN_PASSWORD;
    else process.env.ADMIN_PASSWORD = password;
  }
});

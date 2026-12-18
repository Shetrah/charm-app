const assert = require('node:assert/strict');
const test = require('node:test');
const db0 = require('../src/supabase-db');
const auth = require('../src/supabase-auth');
const { hashPassword } = require('../src/auth');

function fakeProfileDatabase(profile, legacy = null) {
  return {
    from(table) {
      assert.equal(table, 'users');
      let columns;
      return {
        select(value) {
          columns = value;
          return this;
        },
        eq() {
          return this;
        },
        async maybeSingle() {
          return { data: columns.includes('password_hash') ? legacy : profile, error: null };
        },
      };
    },
  };
}

test('refreshes an expired Supabase access token and resolves the shop profile', async () => {
  const profile = { id: 8, role: 'customer', email: 'shopper@example.com' };
  const db = fakeProfileDatabase(profile);
  db.auth = { getUser: async () => ({ data: { user: null }, error: { status: 401 } }) };
  const previous = db0.openAuth;
  db0.openAuth = () => ({
    auth: {
      refreshSession: async () => ({
        data: {
          user: { id: 'auth-user-8' },
          session: { access_token: 'fresh-access', refresh_token: 'fresh-refresh' },
        },
        error: null,
      }),
    },
  });

  try {
    const result = await auth.userFromToken(db, 'expired-access', 'valid-refresh');
    assert.deepEqual(result.user, profile);
    assert.equal(result.session.access_token, 'fresh-access');
    assert.equal(result.session.refresh_token, 'fresh-refresh');
  } finally {
    db0.openAuth = previous;
  }
});

test('treats a legacy custom session cookie as signed out instead of returning an API error', async () => {
  const db = fakeProfileDatabase(null);
  db.auth = {
    getUser: async token => {
      assert.equal(token, 'old-custom-session-token');
      return { data: { user: null }, error: { code: 'bad_jwt', status: 403, message: 'invalid JWT' } };
    },
  };
  const result = await auth.userFromToken(db, 'old-custom-session-token', null);
  assert.deepEqual(result, { user: null, session: null });
});

test('migrates a verified legacy password into Supabase Auth on first login', async () => {
  const legacy = {
    id: 14,
    name: 'Legacy Shopper',
    email: 'legacy@example.com',
    password_hash: hashPassword('correct-password'),
    auth_user_id: null,
  };
  const profile = { id: legacy.id, name: legacy.name, email: legacy.email, role: 'customer' };
  const db = fakeProfileDatabase(profile, legacy);
  let createdUser;
  let linkedAccount;
  db.auth = {
    admin: {
      createUser: async details => {
        createdUser = details;
        return { data: { user: { id: 'auth-user-14' } }, error: null };
      },
    },
  };
  db.rpc = async (name, args) => {
    linkedAccount = { name, args };
    return { data: null, error: null };
  };

  let signInCount = 0;
  const previous = db0.openAuth;
  db0.openAuth = () => ({
    auth: {
      signInWithPassword: async () => {
        signInCount++;
        if (signInCount === 1) {
          return { data: {}, error: { code: 'invalid_credentials', message: 'Invalid login credentials' } };
        }
        return {
          data: {
            user: { id: 'auth-user-14' },
            session: { access_token: 'access', refresh_token: 'refresh' },
          },
          error: null,
        };
      },
    },
  });

  try {
    const result = await auth.signIn(db, legacy.email, 'correct-password');
    assert.deepEqual(result.user, profile);
    assert.equal(result.session.access_token, 'access');
    assert.equal(createdUser.password, 'correct-password');
    assert.equal(createdUser.email_confirm, true);
    assert.equal(linkedAccount.name, 'link_legacy_auth_user');
    assert.equal(linkedAccount.args.p_user_id, legacy.id);
    assert.equal(linkedAccount.args.p_auth_user_id, 'auth-user-14');
  } finally {
    db0.openAuth = previous;
  }
});

test('registers new accounts in Supabase Auth and links the returned profile', async () => {
  const profile = { id: 21, name: 'New Shopper', email: 'new@example.com', role: 'customer' };
  const db = {
    auth: {
      admin: {
        createUser: async details => {
          assert.equal(details.email, profile.email);
          assert.equal(details.password, 'new-password');
          assert.equal(details.email_confirm, true);
          return { data: { user: { id: 'auth-user-21' } }, error: null };
        },
      },
    },
    rpc: async (name, args) => {
      assert.equal(name, 'register_customer_auth');
      assert.equal(args.p_auth_user_id, 'auth-user-21');
      assert.equal(args.p_email, profile.email);
      assert.equal(Object.hasOwn(args, 'p_password'), false);
      return { data: profile, error: null };
    },
  };
  const previous = db0.openAuth;
  db0.openAuth = () => ({
    auth: {
      signInWithPassword: async credentials => {
        assert.equal(credentials.email, profile.email);
        assert.equal(credentials.password, 'new-password');
        return {
          data: {
            user: { id: 'auth-user-21' },
            session: { access_token: 'access', refresh_token: 'refresh' },
          },
          error: null,
        };
      },
    },
  });

  try {
    const result = await auth.registerCustomer(db, {
      email: profile.email,
      password: 'new-password',
      name: profile.name,
      phone: null,
      lang: 'en',
      referralCode: 'NEW1234',
      referredByCode: null,
    });
    assert.deepEqual(result.user, profile);
    assert.equal(result.session.access_token, 'access');
  } finally {
    db0.openAuth = previous;
  }
});

test('creates a customer profile when a valid Supabase Auth user has none', async () => {
  const profile = {
    id: 33,
    name: 'Auth Shopper',
    email: 'auth-shopper@example.com',
    role: 'customer',
    lang: 'sw',
    referral_code: 'AUT1234',
  };
  const db = {
    from(table) {
      assert.equal(table, 'users');
      return {
        select() { return this; },
        eq() { return this; },
        async maybeSingle() { return { data: null, error: null }; },
      };
    },
    async rpc(name, args) {
      assert.equal(name, 'register_customer_auth');
      assert.equal(args.p_auth_user_id, 'auth-user-33');
      assert.equal(args.p_name, profile.name);
      assert.equal(args.p_email, profile.email);
      assert.equal(args.p_lang, 'sw');
      assert.equal(args.p_referral_code, 'AUT1234');
      assert.equal(args.p_referred_by_code, null);
      return { data: profile, error: null };
    },
  };
  const previousAuth = db0.openAuth;
  const previousCode = db0.newReferralCode;
  db0.newReferralCode = async () => profile.referral_code;
  db0.openAuth = () => ({
    auth: {
      signInWithPassword: async () => ({
        data: {
          user: {
            id: 'auth-user-33',
            email: profile.email,
            user_metadata: { name: profile.name, lang: 'sw' },
          },
          session: { access_token: 'access', refresh_token: 'refresh' },
        },
        error: null,
      }),
    },
  });

  try {
    const result = await auth.signIn(db, profile.email, 'password-from-auth');
    assert.deepEqual(result.user, profile);
    assert.equal(result.session.access_token, 'access');
  } finally {
    db0.openAuth = previousAuth;
    db0.newReferralCode = previousCode;
  }
});

test('links an authenticated user to a matching legacy profile without changing its role', async () => {
  const legacy = {
    id: 44,
    auth_user_id: null,
    password_hash: hashPassword('same-password'),
  };
  const profile = {
    id: legacy.id,
    name: 'Existing Admin',
    email: 'existing-admin@example.com',
    role: 'admin',
  };
  let linked = false;
  const db = {
    from(table) {
      assert.equal(table, 'users');
      let columns;
      let filter;
      return {
        select(value) { columns = value; return this; },
        eq(field) { filter = field; return this; },
        async maybeSingle() {
          if (columns.includes('password_hash')) return { data: legacy, error: null };
          if (filter === 'auth_user_id') return { data: linked ? profile : null, error: null };
          return { data: null, error: null };
        },
      };
    },
    async rpc(name, args) {
      assert.equal(name, 'link_legacy_auth_user');
      assert.equal(args.p_user_id, legacy.id);
      linked = true;
      return { data: null, error: null };
    },
  };
  const previous = db0.openAuth;
  db0.openAuth = () => ({
    auth: {
      signInWithPassword: async credentials => {
        assert.equal(credentials.password, 'same-password');
        return {
          data: {
            user: { id: 'auth-user-44', email: profile.email, user_metadata: { name: profile.name } },
            session: { access_token: 'access', refresh_token: 'refresh' },
          },
          error: null,
        };
      },
    },
  });

  try {
    const result = await auth.signIn(db, profile.email, 'same-password');
    assert.deepEqual(result.user, profile);
    assert.equal(linked, true);
  } finally {
    db0.openAuth = previous;
  }
});

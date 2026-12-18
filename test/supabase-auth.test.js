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
          return { data: columns.startsWith('id,name,email,password_hash') ? legacy : profile, error: null };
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

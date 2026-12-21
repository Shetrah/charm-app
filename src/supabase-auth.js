const db0 = require('./supabase-db');
const { verifyPassword } = require('./auth');

const SESSION_DAYS = 30;
const PROFILE_FIELDS = 'id,name,email,phone,role,lang,referral_code,referred_by,rewards_claimed';
const LANGUAGES = new Set(['en', 'sw', 'zh']);

function codedError(code, message = code) {
  const error = new Error(message);
  error.code = code;
  return error;
}

function supabaseError(error, prefix) {
  const result = new Error(`${prefix}: ${error.message}`);
  result.code = error.code;
  result.status = error.status;
  return result;
}

function isInvalidCredentials(error) {
  return error?.code === 'invalid_credentials' || /invalid login credentials/i.test(error?.message || '');
}

function isAlreadyRegistered(error) {
  return ['user_already_exists', 'email_exists'].includes(error?.code) ||
    /already (registered|exists)/i.test(error?.message || '');
}

async function findProfileForAuthUser(db, authUserId) {
  const { data, error } = await db.from('users')
    .select(PROFILE_FIELDS)
    .eq('auth_user_id', authUserId)
    .maybeSingle();
  if (error) throw supabaseError(error, 'Unable to load account profile');
  return data;
}

async function profileForAuthUser(db, authUserId) {
  const profile = await findProfileForAuthUser(db, authUserId);
  if (!profile) throw codedError('account_profile_missing');
  return profile;
}

async function linkLegacyAccount(db, userId, authUserId) {
  const { error } = await db.rpc('link_legacy_auth_user', {
    p_user_id: userId,
    p_auth_user_id: authUserId,
  });
  if (error) throw supabaseError(error, 'Unable to link existing account to Supabase Auth');
}

async function ensureProfileForAuthUser(db, authUser, password) {
  const linkedProfile = await findProfileForAuthUser(db, authUser.id);
  if (linkedProfile) return linkedProfile;

  const email = String(authUser.email || '').trim().toLowerCase();
  if (!email) throw codedError('account_profile_missing');

  const { data: existingProfile, error: existingError } = await db.from('users')
    .select('id,auth_user_id,password_hash')
    .eq('email', email)
    .maybeSingle();
  if (existingError) throw supabaseError(existingError, 'Unable to find shop profile for Auth account');

  if (existingProfile) {
    if (existingProfile.auth_user_id === authUser.id) return profileForAuthUser(db, authUser.id);
    if (existingProfile.auth_user_id || !existingProfile.password_hash ||
        !verifyPassword(password, existingProfile.password_hash)) {
      throw codedError('account_profile_conflict');
    }
    await linkLegacyAccount(db, existingProfile.id, authUser.id);
    return profileForAuthUser(db, authUser.id);
  }

  const metadata = authUser.user_metadata || {};
  const emailName = email.split('@')[0].replace(/[._+-]+/g, ' ').trim();
  const name = typeof metadata.name === 'string' && metadata.name.trim().length <= 100
    ? metadata.name.trim()
    : (emailName.slice(0, 100) || 'Sokogo customer');
  const phone = typeof metadata.phone === 'string' && metadata.phone.length <= 40
    ? metadata.phone
    : null;
  const lang = LANGUAGES.has(metadata.lang) ? metadata.lang : 'en';
  const referralCode = await db0.newReferralCode(db, name);
  const { data: profile, error } = await db.rpc('register_customer_auth', {
    p_auth_user_id: authUser.id,
    p_name: name,
    p_email: email,
    p_phone: phone,
    p_lang: lang,
    p_referral_code: referralCode,
    p_referred_by_code: null,
  });
  if (error) {
    const retryProfile = await findProfileForAuthUser(db, authUser.id);
    if (retryProfile) return retryProfile;
    throw supabaseError(error, 'Unable to create shop profile for Auth account');
  }
  if (!profile) throw codedError('account_profile_missing');
  return profile;
}

async function signInWithClient(authClient, email, password) {
  const { data, error } = await authClient.auth.signInWithPassword({ email, password });
  if (error) throw error;
  if (!data.user || !data.session) throw codedError('auth_session_missing');
  if (data.user.email_confirmed_at === null) throw codedError('email_not_confirmed');
  return { authUser: data.user, session: data.session };
}

async function registerCustomer(db, details) {
  const { data: created, error: createError } = await db.auth.admin.createUser({
    email: details.email,
    password: details.password,
    email_confirm: false,
    user_metadata: { name: details.name, phone: details.phone, lang: details.lang },
  });
  if (createError) {
    if (isAlreadyRegistered(createError)) throw codedError('email_taken');
    throw supabaseError(createError, 'Unable to create Supabase Auth account');
  }
  if (!created.user) throw codedError('auth_user_missing');

  const { data: profile, error: profileError } = await db.rpc('register_customer_auth', {
    p_auth_user_id: created.user.id,
    p_name: details.name,
    p_email: details.email,
    p_phone: details.phone,
    p_lang: details.lang,
    p_referral_code: details.referralCode,
    p_referred_by_code: details.referredByCode,
  });
  if (profileError) {
    const { error: cleanupError } = await db.auth.admin.deleteUser(created.user.id);
    if (cleanupError) console.error('Unable to remove unlinked Supabase Auth account:', cleanupError.message);
    throw supabaseError(profileError, 'Unable to create account profile');
  }

  const resendRequest = { type: 'signup', email: details.email };
  if (details.emailRedirectTo) resendRequest.options = { emailRedirectTo: details.emailRedirectTo };
  const { error: mailError } = await db0.openAuth().auth.resend(resendRequest);
  if (mailError) throw supabaseError(mailError, 'Unable to send verification email; request another email from sign in');
  return { user: profile, session: null, verificationRequired: true };
}

async function signIn(db, email, password) {
  const authClient = db0.openAuth();
  try {
    const { authUser, session } = await signInWithClient(authClient, email, password);
    return { user: await ensureProfileForAuthUser(db, authUser, password), session };
  } catch (error) {
    if (!isInvalidCredentials(error)) throw supabaseError(error, 'Supabase Auth sign-in failed');
  }

  const { data: legacy, error: legacyError } = await db.from('users')
    .select('id,name,email,password_hash,auth_user_id')
    .eq('email', email)
    .maybeSingle();
  if (legacyError) throw supabaseError(legacyError, 'Unable to load account for sign-in');
  if (!legacy || legacy.auth_user_id || !legacy.password_hash || !verifyPassword(password, legacy.password_hash)) {
    throw codedError('bad_credentials');
  }

  let authUserId;
  const { data: created, error: createError } = await db.auth.admin.createUser({
    email: legacy.email,
    password,
    email_confirm: true,
    user_metadata: { name: legacy.name },
  });
  if (!createError) {
    if (!created.user) throw codedError('auth_user_missing');
    authUserId = created.user.id;
  } else if (isAlreadyRegistered(createError)) {
    try {
      const { authUser, session } = await signInWithClient(authClient, email, password);
      await linkLegacyAccount(db, legacy.id, authUser.id);
      return { user: await profileForAuthUser(db, authUser.id), session };
    } catch (error) {
      if (isInvalidCredentials(error)) throw codedError('bad_credentials');
      throw error;
    }
  } else {
    throw supabaseError(createError, 'Unable to migrate account to Supabase Auth');
  }

  try {
    await linkLegacyAccount(db, legacy.id, authUserId);
  } catch (error) {
    const { error: cleanupError } = await db.auth.admin.deleteUser(authUserId);
    if (cleanupError) console.error('Unable to remove unlinked Supabase Auth account:', cleanupError.message);
    throw error;
  }

  const { authUser, session } = await signInWithClient(authClient, email, password);
  return { user: await profileForAuthUser(db, authUser.id), session };
}

async function userFromToken(db, accessToken, refreshToken) {
  if (!accessToken && !refreshToken) return { user: null, session: null };
  let authUser = null;
  let session = null;

  if (accessToken) {
    const { data, error } = await db.auth.getUser(accessToken);
    const invalidToken = error && (
      [400, 401].includes(error.status) ||
      error.code === 'bad_jwt' ||
      error.code === 'token_not_found'
    );
    if (error && !invalidToken) {
      throw supabaseError(error, 'Unable to validate Supabase Auth session');
    }
    if (!error) authUser = data.user;
  }

  if (!authUser && refreshToken) {
    const { data, error } = await db0.openAuth().auth.refreshSession({ refresh_token: refreshToken });
    if (error) {
      if ([400, 401].includes(error.status)) return { user: null, session: null };
      throw supabaseError(error, 'Unable to refresh Supabase Auth session');
    }
    authUser = data.user;
    session = data.session;
  }

  return {
    user: authUser ? await profileForAuthUser(db, authUser.id) : null,
    session,
  };
}

async function destroySession(db, accessToken, refreshToken) {
  if (!accessToken && !refreshToken) return;
  if (accessToken) {
    const { error } = await db.auth.admin.signOut(accessToken, 'local');
    if (!error) return;
    if (![400, 401, 403].includes(error.status)) {
      throw supabaseError(error, 'Unable to sign out Supabase Auth session');
    }
  }
  if (refreshToken) {
    const { data, error } = await db0.openAuth().auth.refreshSession({ refresh_token: refreshToken });
    if (error) {
      if ([400, 401].includes(error.status)) return;
      throw supabaseError(error, 'Unable to refresh Supabase Auth session for sign-out');
    }
    if (data.session?.access_token) {
      const { error: signOutError } = await db.auth.admin.signOut(data.session.access_token, 'local');
      if (signOutError && ![400, 401, 403].includes(signOutError.status)) {
        throw supabaseError(signOutError, 'Unable to sign out Supabase Auth session');
      }
    }
  }
}

module.exports = { SESSION_DAYS, destroySession, registerCustomer, signIn, userFromToken };

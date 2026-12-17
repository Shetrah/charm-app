const crypto = require('node:crypto');

const SESSION_DAYS = 30;
const sha256 = value => crypto.createHash('sha256').update(value).digest('hex');

async function createSession(db, userId) {
  const token = crypto.randomBytes(32).toString('base64url');
  const { error } = await db.from('sessions').insert({
    token_hash: sha256(token),
    user_id: userId,
    expires_at: Date.now() + SESSION_DAYS * 864e5,
  });
  if (error) throw new Error(`Unable to create session: ${error.message}`);
  return token;
}

async function userFromToken(db, token) {
  if (!token) return null;
  const { data: session, error } = await db.from('sessions')
    .select('user_id')
    .eq('token_hash', sha256(token))
    .gt('expires_at', Date.now())
    .maybeSingle();
  if (error) throw new Error(`Unable to read session: ${error.message}`);
  if (!session) return null;
  const result = await db.from('users').select('*').eq('id', session.user_id).maybeSingle();
  if (result.error) throw new Error(`Unable to read user session: ${result.error.message}`);
  return result.data;
}

async function destroySession(db, token) {
  if (!token) return;
  const { error } = await db.from('sessions').delete().eq('token_hash', sha256(token));
  if (error) throw new Error(`Unable to delete session: ${error.message}`);
}

module.exports = { createSession, destroySession, SESSION_DAYS, userFromToken };

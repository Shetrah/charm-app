const { createApp } = require('../src/server');

let appPromise;

function initializationErrorCode(error) {
  const message = String(error?.message || '');
  if (/SUPABASE_(URL|SERVICE_ROLE_KEY|ANON_KEY).*required/i.test(message)) return 'supabase_env_missing';
  if (/schema is unavailable|column .* does not exist|migration/i.test(message)) return 'supabase_migrations_required';
  return 'supabase_unavailable';
}

function rewriteRequest(req) {
  const url = new URL(req.url, 'http://localhost');
  const route = url.searchParams.get('route');
  if (route !== null) {
    url.searchParams.delete('route');
    req.url = `/api/${route}${url.search ? url.search : ''}`;
  }
}

module.exports = async function handler(req, res) {
  try {
    if (!appPromise) {
      appPromise = createApp().catch(error => {
        appPromise = null;
        throw error;
      });
    }
    const { app } = await appPromise;
    rewriteRequest(req);
    return app.handle(req, res);
  } catch (error) {
    console.error('Vercel app initialization failed', error);
    if (!res.headersSent) {
      res.statusCode = 503;
      res.setHeader('Content-Type', 'application/json; charset=utf-8');
      res.setHeader('Cache-Control', 'no-store');
      res.end(JSON.stringify({ error: initializationErrorCode(error) }));
    }
  }
};

module.exports.config = { api: { bodyParser: false } };
module.exports.rewriteRequest = rewriteRequest;
module.exports.initializationErrorCode = initializationErrorCode;

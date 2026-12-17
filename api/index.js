const { createApp } = require('../src/server');

let appPromise;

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
    appPromise ||= createApp();
    const { app } = await appPromise;
    rewriteRequest(req);
    return app.handle(req, res);
  } catch (error) {
    console.error('Vercel app initialization failed', error);
    if (!res.headersSent) {
      res.statusCode = 500;
      res.setHeader('Content-Type', 'application/json; charset=utf-8');
      res.end(JSON.stringify({ error: 'server_initialization_failed' }));
    }
  }
};

module.exports.config = { api: { bodyParser: false } };
module.exports.rewriteRequest = rewriteRequest;

function publicSiteUrl(req, env = process.env) {
  const candidates = [env.SITE_URL, env.VERCEL_PROJECT_PRODUCTION_URL && `https://${env.VERCEL_PROJECT_PRODUCTION_URL}`, req.headers.origin, req.headers.host && `${env.NODE_ENV === 'production' ? 'https' : 'http'}://${req.headers.host}`];
  let local;
  for (const value of candidates) {
    if (!value) continue;
    try {
      const url = new URL(value);
      if (!['https:', 'http:'].includes(url.protocol) || url.username || url.password) continue;
      if (['localhost', '127.0.0.1', '[::1]'].includes(url.hostname)) { local ||= url.origin; continue; }
      return url.origin;
    } catch {}
  }
  if (env.NODE_ENV !== 'production' && local) return local;
  throw new Error('public_site_url_required');
}
module.exports = { publicSiteUrl };

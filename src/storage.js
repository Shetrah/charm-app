const crypto = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');

function storageSettings() {
  const url = process.env.SUPABASE_URL?.replace(/\/+$/, '');
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) throw new Error('SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY are required for product image uploads');
  return { url, key };
}

async function saveProductImage({ image, contentType, extension, uploadsDir }) {
  const filename = crypto.randomBytes(16).toString('hex') + extension;
  const url = process.env.NODE_ENV !== 'test' && (process.env.SUPABASE_URL || process.env.SUPABASE_SERVICE_ROLE_KEY)
    ? storageSettings()
    : null;

  if (url) {
    const response = await fetch(`${url.url}/storage/v1/object/product-images/${filename}`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${url.key}`,
        apikey: url.key,
        'Content-Type': contentType,
        'x-upsert': 'false',
      },
      body: image,
    });
    if (!response.ok) throw new Error(`Supabase Storage upload failed with HTTP ${response.status}`);
    return `${url.url}/storage/v1/object/public/product-images/${filename}`;
  }

  if (process.env.NODE_ENV === 'production') {
    throw new Error('Supabase Storage environment variables are required in production');
  }
  fs.mkdirSync(uploadsDir, { recursive: true });
  fs.writeFileSync(path.join(uploadsDir, filename), image, { flag: 'wx' });
  return `/uploads/${filename}`;
}

async function removeProductImage(imageUrl, uploadsDir) {
  if (typeof imageUrl !== 'string' || !imageUrl) return;
  const settings = process.env.NODE_ENV !== 'test' && (process.env.SUPABASE_URL || process.env.SUPABASE_SERVICE_ROLE_KEY)
    ? storageSettings()
    : null;
  if (settings) {
    const prefix = `${settings.url}/storage/v1/object/public/product-images/`;
    const filename = imageUrl.startsWith(prefix) ? imageUrl.slice(prefix.length) : '';
    if (!/^[a-f0-9]{32}\.(?:png|jpg|webp)$/.test(filename)) return;
    const response = await fetch(`${settings.url}/storage/v1/object/product-images`, {
      method: 'DELETE',
      headers: {
        Authorization: `Bearer ${settings.key}`,
        apikey: settings.key,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ prefixes: [filename] }),
    });
    if (!response.ok && response.status !== 404) {
      throw new Error(`Supabase Storage delete failed with HTTP ${response.status}`);
    }
    return;
  }
  if (!/^\/uploads\/[a-f0-9]{32}\.(?:png|jpg|webp)$/.test(imageUrl)) return;
  try {
    fs.unlinkSync(path.join(uploadsDir, path.basename(imageUrl)));
  } catch (error) {
    if (error.code !== 'ENOENT') throw error;
  }
}

module.exports = { saveProductImage, removeProductImage, storageSettings };

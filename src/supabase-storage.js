const crypto = require('node:crypto');
const path = require('node:path');

const BUCKET = 'product-images';
const IMAGE_NAME = /^[a-f0-9]{32}\.(?:png|jpg|webp)$/;

async function saveProductImage(db, { image, contentType, extension }) {
  const filename = `${crypto.randomBytes(16).toString('hex')}${extension}`;
  const { error } = await db.storage.from(BUCKET).upload(filename, image, {
    contentType,
    upsert: false,
  });
  if (error) throw new Error(`Supabase Storage upload failed: ${error.message}`);
  const { data } = db.storage.from(BUCKET).getPublicUrl(filename);
  return data.publicUrl;
}

async function removeProductImage(db, imageUrl) {
  if (typeof imageUrl !== 'string' || !imageUrl) return;
  const bucketMarker = `/storage/v1/object/public/${BUCKET}/`;
  const index = imageUrl.indexOf(bucketMarker);
  if (index < 0) return;
  const filename = path.basename(imageUrl.slice(index + bucketMarker.length));
  if (!IMAGE_NAME.test(filename)) return;
  const { error } = await db.storage.from(BUCKET).remove([filename]);
  if (error) throw new Error(`Supabase Storage delete failed: ${error.message}`);
}

module.exports = { removeProductImage, saveProductImage };

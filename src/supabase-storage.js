const crypto = require('node:crypto');
const path = require('node:path');

const BUCKET = 'product-images';
const IMAGE_NAME = /^[a-f0-9]{32}\.(?:png|jpg|webp)$/;
const MAX_IMAGE_SIZE = 4 * 1024 * 1024;

function storageFailure(code, message, cause) {
  const error = new Error(message, { cause });
  error.code = code;
  return error;
}

function isMissingBucket(error) {
  return Number(error?.statusCode || error?.status) === 404 || /bucket not found/i.test(error?.message || '');
}

async function getProductImageBucket(storage) {
  try {
    return await storage.getBucket(BUCKET);
  } catch (error) {
    throw storageFailure('image_storage_unavailable', 'Unable to access the product-images bucket.', error);
  }
}

async function ensureProductImageBucket(storage) {
  const { data: existing, error: lookupError } = await getProductImageBucket(storage);
  if (!lookupError) {
    if (!existing.public) {
      throw storageFailure('image_storage_unavailable', 'The product-images bucket must be public.');
    }
    return;
  }
  if (!isMissingBucket(lookupError)) {
    throw storageFailure('image_storage_unavailable', 'Unable to access the product-images bucket.', lookupError);
  }

  let createError;
  try {
    ({ error: createError } = await storage.createBucket(BUCKET, {
      public: true,
      fileSizeLimit: MAX_IMAGE_SIZE,
      allowedMimeTypes: ['image/png', 'image/jpeg', 'image/webp'],
    }));
  } catch (error) {
    throw storageFailure('image_storage_unavailable', 'Unable to prepare the product-images bucket.', error);
  }
  if (!createError) return;

  if (Number(createError.statusCode || createError.status) === 409 || /already exists/i.test(createError.message || '')) {
    const { data: bucket, error } = await getProductImageBucket(storage);
    if (!error && bucket.public) return;
  }
  throw storageFailure('image_storage_unavailable', 'Unable to prepare the product-images bucket.', createError);
}

async function saveProductImage(db, { image, contentType, extension }) {
  await ensureProductImageBucket(db.storage);
  const filename = `${crypto.randomBytes(16).toString('hex')}${extension}`;
  let error;
  try {
    ({ error } = await db.storage.from(BUCKET).upload(filename, image, {
      contentType,
      upsert: false,
    }));
  } catch (cause) {
    throw storageFailure('image_upload_failed', 'Supabase Storage could not receive the product image.', cause);
  }
  if (error) throw storageFailure('image_upload_failed', 'Supabase Storage rejected the product image.', error);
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

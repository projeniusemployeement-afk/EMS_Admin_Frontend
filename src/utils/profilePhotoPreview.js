export const PROFILE_PHOTO_MIME_TYPES = new Set(["image/jpeg", "image/png", "image/webp"]);
export const PROFILE_PHOTO_MAX_BYTES = 4 * 1024 * 1024;

export function prepareProfilePhoto(file, objectUrlApi = URL) {
  if (!file) return { file: null, previewUrl: null, error: "" };
  if (!PROFILE_PHOTO_MIME_TYPES.has(file.type)) return { file: null, previewUrl: null, error: "Choose a JPEG, PNG, or WebP image." };
  if (file.size > PROFILE_PHOTO_MAX_BYTES) return { file: null, previewUrl: null, error: "Choose an image smaller than 4 MB." };
  try { return { file, previewUrl: objectUrlApi.createObjectURL(file), error: "" }; }
  catch { return { file: null, previewUrl: null, error: "The selected image could not be previewed. Choose another image." }; }
}

export function getDisplayedProfilePhotoUrl(previewUrl, savedPhotoUrl) {
  return previewUrl || savedPhotoUrl || null;
}

export function releaseProfilePhotoPreview(previewUrl, objectUrlApi = URL) {
  if (previewUrl) objectUrlApi.revokeObjectURL(previewUrl);
}

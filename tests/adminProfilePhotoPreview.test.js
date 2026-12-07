import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { getDisplayedProfilePhotoUrl, prepareProfilePhoto, releaseProfilePhotoPreview } from "../src/utils/profilePhotoPreview.js";

function objectUrlStub() {
  let nextId = 0;
  const created = [];
  const revoked = [];
  return {
    created,
    revoked,
    createObjectURL(file) { const url = `blob:profile-photo-${++nextId}`; created.push({ file, url }); return url; },
    revokeObjectURL(url) { revoked.push(url); }
  };
}

test("selecting a valid photo immediately creates a preview and a later selection replaces it", () => {
  const urls = objectUrlStub();
  const firstFile = { name: "first.png", type: "image/png", size: 100 };
  const secondFile = { name: "second.webp", type: "image/webp", size: 200 };
  const first = prepareProfilePhoto(firstFile, urls);
  assert.equal(first.file, firstFile);
  assert.equal(first.previewUrl, "blob:profile-photo-1");
  assert.equal(getDisplayedProfilePhotoUrl(first.previewUrl, "saved-photo-url"), first.previewUrl);

  const second = prepareProfilePhoto(secondFile, urls);
  assert.equal(second.file, secondFile);
  assert.equal(second.previewUrl, "blob:profile-photo-2");
  assert.equal(getDisplayedProfilePhotoUrl(second.previewUrl, "saved-photo-url"), second.previewUrl);
  releaseProfilePhotoPreview(first.previewUrl, urls);
  releaseProfilePhotoPreview(second.previewUrl, urls);
  assert.deepEqual(urls.revoked, [first.previewUrl, second.previewUrl]);
});

test("cancelled preview falls back to saved photo or initials and invalid files are rejected without creating URLs", () => {
  const urls = objectUrlStub();
  const badType = prepareProfilePhoto({ type: "image/gif", size: 1 }, urls);
  const tooLarge = prepareProfilePhoto({ type: "image/jpeg", size: 4 * 1024 * 1024 + 1 }, urls);
  assert.match(badType.error, /JPEG, PNG, or WebP/);
  assert.match(tooLarge.error, /smaller than 4 MB/);
  assert.equal(badType.file, null);
  assert.equal(tooLarge.file, null);
  assert.equal(urls.created.length, 0);
  assert.equal(getDisplayedProfilePhotoUrl(null, "saved-photo-url"), "saved-photo-url");
  assert.equal(getDisplayedProfilePhotoUrl(null, null), null);
});

test("selection previews locally and only explicit confirmation uploads", () => {
  const component = readFileSync(new URL("../src/page/AdminProfilePage.jsx", import.meta.url), "utf8");
  const stylesheet = readFileSync(new URL("../src/page/AdminProfilePage.css", import.meta.url), "utf8");
  assert.match(component, /onChange=\{handlePhotoSelection\}/);
  assert.match(component, /choosePhoto\(event\.currentTarget\.files\?\.\[0\]\)/);
  assert.match(component, /setPendingPhoto\(selection\.file\)/);
  assert.match(component, /setPreviewUrl\(selection\.previewUrl\)/);
  assert.match(component, /Confirm &amp; Upload/);
  assert.match(component, /onClick=\{savePhoto\}/);
  const selectionHandler = component.slice(component.indexOf("function choosePhoto"), component.indexOf("function handlePhotoSelection"));
  assert.doesNotMatch(selectionHandler, /adminApi\.request/);
  assert.equal((component.match(/adminApi\.request\("\/users\/me\/photo", \{ method: "PUT", body \}\)/g) || []).length, 1);
  assert.match(component, /onClick=\{\(\) => \{ setPreviewUrl\(null\); setPendingPhoto\(null\)/);
  assert.equal((component.match(/src=\{displayedPhotoUrl\}/g) || []).length, 2);
  assert.match(component, /getDisplayedProfilePhotoUrl\(previewUrl, profilePhotoUrl\)/);
  assert.match(component, /releaseProfilePhotoPreview\(previewUrl\)/);
  assert.match(stylesheet, /\.admin-profile-photo-tools img,.admin-profile-page \.admin-profile-avatar-photo \{[^}]*width:76px;[^}]*height:76px;/);
  assert.match(stylesheet, /@media\(max-width:540px\)[\s\S]*?\.admin-profile-avatar-photo/);
});

test("replacing a selection revokes the previous preview and invalid files cannot be uploaded", () => {
  const urls = objectUrlStub();
  const first = prepareProfilePhoto({ name: "first.png", type: "image/png", size: 100 }, urls);
  const second = prepareProfilePhoto({ name: "second.jpg", type: "image/jpeg", size: 200 }, urls);
  releaseProfilePhotoPreview(first.previewUrl, urls);
  assert.equal(getDisplayedProfilePhotoUrl(second.previewUrl, "saved-photo-url"), second.previewUrl);
  assert.deepEqual(urls.revoked, [first.previewUrl]);

  const invalidType = prepareProfilePhoto({ name: "not-image.gif", type: "image/gif", size: 100 }, urls);
  const invalidSize = prepareProfilePhoto({ name: "large.png", type: "image/png", size: 4 * 1024 * 1024 + 1 }, urls);
  assert.equal(invalidType.file, null);
  assert.equal(invalidType.previewUrl, null);
  assert.equal(invalidSize.file, null);
  assert.equal(invalidSize.previewUrl, null);
  assert.equal(urls.created.length, 2);
  releaseProfilePhotoPreview(second.previewUrl, urls);
  assert.deepEqual(urls.revoked, [first.previewUrl, second.previewUrl]);
});

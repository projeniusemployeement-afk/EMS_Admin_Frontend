import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { ADMIN_PROFILE_CAMERA_ERROR_TIMEOUT_MS, ADMIN_PROFILE_MESSAGE_TIMEOUT_MS, clearScheduledMessage, isStrongAdminPassword, scheduleAutoDismiss, schedulePhotoErrorDismiss, togglePasswordVisibility, validateAdminPassword, validateAdminProfile } from "../src/utils/adminProfileValidation.js";

test("profile validation trims fields, requires a valid name and email, and leaves optional fields optional", () => {
  const valid = validateAdminProfile({ name: "  Admin Name ", email: " ADMIN@EXAMPLE.COM ", department: "  ", designation: "  Lead  " });
  assert.deepEqual(valid.errors, {});
  assert.deepEqual(valid.values, { name: "Admin Name", email: "admin@example.com", department: "", designation: "Lead" });
  assert.deepEqual(validateAdminProfile({ name: "  ", email: "wrong" }).errors, { name: "Full name is required.", email: "Enter a valid email address." });
  assert.ok(validateAdminProfile({ name: "A".repeat(121), email: "person@example.com", department: "D".repeat(101) }).errors.name);
  assert.ok(validateAdminProfile({ name: "Admin", email: "person@example.com", designation: "T".repeat(121) }).errors.designation);
});

test("password validation mirrors the backend policy and requires confirmation", () => {
  assert.equal(isStrongAdminPassword("abcdefghij12"), true);
  assert.equal(isStrongAdminPassword("Abcdefgh!123"), true);
  assert.equal(isStrongAdminPassword("Abcdefgh!!!"), false);
  assert.equal(isStrongAdminPassword("a1".repeat(65)), false);
  assert.deepEqual(validateAdminPassword({ currentPassword: " ", newPassword: "short", confirmPassword: "different" }), {
    currentPassword: "Current password is required.",
    newPassword: "Use 12–128 characters with at least one letter and one number.",
    confirmPassword: "The passwords do not match."
  });
  assert.deepEqual(validateAdminPassword({ currentPassword: "old-password", newPassword: "ValidPassword123", confirmPassword: "ValidPassword123" }), {});
});

test("password visibility toggles independently per field", () => {
  const initial = { currentPassword: false, newPassword: false, confirmPassword: false };
  const next = togglePasswordVisibility(initial, "newPassword");
  assert.deepEqual(next, { currentPassword: false, newPassword: true, confirmPassword: false });
  assert.deepEqual(initial, { currentPassword: false, newPassword: false, confirmPassword: false });
});

test("temporary messages clear after their timeout and scheduled timers can be cancelled", async () => {
  const timers = {};
  let value = "";
  const setter = next => { value = typeof next === "function" ? next(value) : next; };
  scheduleAutoDismiss(setter, timers, "test", "Saved", "", 5);
  assert.equal(value, "Saved");
  await new Promise(resolve => setTimeout(resolve, 15));
  assert.equal(value, "");
  scheduleAutoDismiss(setter, timers, "cancelled", "Error", "", 20);
  clearScheduledMessage(timers, "cancelled");
  await new Promise(resolve => setTimeout(resolve, 30));
  assert.equal(value, "Error");
});

test("camera errors, inline save status, and profile toast use three-second dismissal", () => {
  const scheduled = [];
  const fakeTimers = { setTimeout(callback, delay) { scheduled.push({ callback, delay }); return scheduled.length; }, clearTimeout() {} };
  const timers = {};
  let cameraError = "";
  schedulePhotoErrorDismiss(next => { cameraError = typeof next === "function" ? next(cameraError) : next; }, timers, "camera", "Camera denied", fakeTimers);
  assert.equal(ADMIN_PROFILE_CAMERA_ERROR_TIMEOUT_MS, 3000);
  assert.equal(scheduled[0].delay, 3000);
  scheduled[0].callback();
  assert.equal(cameraError, "");
  assert.equal(ADMIN_PROFILE_MESSAGE_TIMEOUT_MS, 3000);
});

test("the /profile route renders AdminProfilePage and its scoped stylesheet is included", () => {
  const routes = readFileSync(new URL("../src/routes/routeConfig.js", import.meta.url), "utf8");
  const profilePage = readFileSync(new URL("../src/page/AdminProfilePage.jsx", import.meta.url), "utf8");
  const profileCss = readFileSync(new URL("../src/page/AdminProfilePage.css", import.meta.url), "utf8");
  const appRoutes = readFileSync(new URL("../src/routes/AppRoutes.jsx", import.meta.url), "utf8");
  assert.match(routes, /path:\s*"\/profile"[\s\S]*?page:\s*AdminProfilePage/);
  assert.match(appRoutes, /const Page = route \? route\.page : AccessDenied;[\s\S]*?<Page \{\.\.\.props\} \/>/);
  assert.match(profilePage, /import "\.\/AdminProfilePage\.css"/);
  assert.match(profileCss, /\.admin-profile-page \.admin-field input\s*\{[^}]*font-size:\s*14px/s);
});

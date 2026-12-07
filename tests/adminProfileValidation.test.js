import test from "node:test";
import assert from "node:assert/strict";
import { clearScheduledMessage, isStrongAdminPassword, scheduleAutoDismiss, togglePasswordVisibility, validateAdminPassword, validateAdminProfile } from "../src/utils/adminProfileValidation.js";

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

const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const passwordPolicy = value => typeof value === "string" && value.length >= 12 && value.length <= 128 && /[A-Za-z]/.test(value) && /\d/.test(value);
export const ADMIN_PROFILE_MESSAGE_TIMEOUT_MS = 3000;
export const ADMIN_PROFILE_CAMERA_ERROR_TIMEOUT_MS = 3000;

export function validateAdminProfile(form) {
  const values = {
    name: String(form.name ?? "").trim(),
    email: String(form.email ?? "").trim().toLowerCase(),
    department: String(form.department ?? "").trim(),
    designation: String(form.designation ?? "").trim()
  };
  const errors = {};
  if (!values.name) errors.name = "Full name is required.";
  else if (values.name.length > 120) errors.name = "Full name must be 120 characters or fewer.";
  if (!values.email) errors.email = "Email address is required.";
  else if (values.email.length > 254 || !emailPattern.test(values.email)) errors.email = "Enter a valid email address.";
  if (values.department.length > 100) errors.department = "Department must be 100 characters or fewer.";
  if (values.designation.length > 120) errors.designation = "Job title must be 120 characters or fewer.";
  return { values, errors };
}

export function validateAdminPassword(form) {
  const errors = {};
  if (!form.currentPassword || !form.currentPassword.trim()) errors.currentPassword = "Current password is required.";
  if (!form.newPassword) errors.newPassword = "New password is required.";
  else if (!passwordPolicy(form.newPassword)) errors.newPassword = "Use 12–128 characters with at least one letter and one number.";
  if (!form.confirmPassword) errors.confirmPassword = "Confirm your new password.";
  else if (form.newPassword !== form.confirmPassword) errors.confirmPassword = "The passwords do not match.";
  return errors;
}

export function togglePasswordVisibility(visibility, field) {
  return { ...visibility, [field]: !visibility[field] };
}

export function isStrongAdminPassword(value) {
  return passwordPolicy(value);
}

export function clearScheduledMessage(timers, key, cancelTimer = clearTimeout) {
  if (timers[key]) cancelTimer(timers[key]);
  delete timers[key];
}

export function scheduleAutoDismiss(setter, timers, key, value, emptyValue = "", duration = ADMIN_PROFILE_MESSAGE_TIMEOUT_MS, timerApi = globalThis) {
  clearScheduledMessage(timers, key, timerApi.clearTimeout);
  setter(value);
  timers[key] = timerApi.setTimeout(() => {
    setter(current => current === value ? emptyValue : current);
    delete timers[key];
  }, duration);
}

export function schedulePhotoErrorDismiss(setter, timers, key, value, timerApi = globalThis) {
  return scheduleAutoDismiss(setter, timers, key, value, "", ADMIN_PROFILE_CAMERA_ERROR_TIMEOUT_MS, timerApi);
}

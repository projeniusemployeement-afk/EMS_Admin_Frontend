export const ROLES = Object.freeze({
  SUPER_ADMIN: "super_admin",
  ADMIN: "admin",
  STAFF: "staff"
});
export const ADMIN_PAGES = [{
  id: "dashboard",
  label: "Dashboard",
  path: "/dashboard"
}, {
  id: "employees",
  label: "Employees",
  path: "/employees"
}, {
  id: "attendance",
  label: "Attendance",
  path: "/attendance"
}, {
  id: "leave",
  label: "Leave requests",
  path: "/leave"
}, {
  id: "calendar",
  label: "Calendar",
  path: "/calendar"
}, {
  id: "notifications",
  label: "Notifications",
  path: "/notifications"
}, {
  id: "reports",
  label: "Reports",
  path: "/reports"
}, {
  id: "work-reports",
  label: "Employee Work Reports",
  path: "/work-reports"
}, {
  id: "profile",
  label: "My profile",
  path: "/profile"
}, {
  id: "settings",
  label: "Settings",
  path: "/settings"
}, {
  id: "user-access",
  label: "User access",
  path: "/user-access"
}, {
  id: "support-requests",
  label: "Support Requests",
  path: "/support-requests"
}];
export function canAccessPage(account, pageId) {
  if (!isAdminPortalAccount(account)) return false;
  if (account.role === ROLES.SUPER_ADMIN) return true;
  return account.role === ROLES.ADMIN && account.permissions?.[pageId] === true;
}
export function isAdminPortalAccount(account) {
  return account?.status === "active" && [ROLES.SUPER_ADMIN, ROLES.ADMIN].includes(account.role);
}
export function accessiblePages(account) {
  return ADMIN_PAGES.filter(page => canAccessPage(account, page.path.slice(1)));
}
export function isSuperAdmin(account) {
  return account?.role === ROLES.SUPER_ADMIN && account.status === "active";
}

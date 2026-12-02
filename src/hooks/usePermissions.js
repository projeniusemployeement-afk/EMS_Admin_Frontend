import { accessiblePages, canAccessPage, isSuperAdmin } from "../utils/permissionUtils.js";
export function usePermissions(account) {
  return {
    pages: accessiblePages(account),
    canAccess: pageId => canAccessPage(account, pageId),
    isSuperAdmin: isSuperAdmin(account)
  };
}

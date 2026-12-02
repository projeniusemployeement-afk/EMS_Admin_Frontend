import { canAccessPage } from "../../../utils/permissionUtils.js";
import AccessDeniedPage from "../../../page/AccessDeniedPage.jsx";
import "./PermissionGuard.css";
export default function PermissionGuard({
  account,
  pageId,
  children,
  fallback
}) {
  if (!canAccessPage(account, pageId)) return fallback ?? <AccessDeniedPage account={account} />;
  return children;
}

import { ADMIN_PAGES } from "../../../utils/permissionUtils.js";
import "./PagePermissions.css";
export default function PagePermissions({
  account,
  onChange,
  readOnly = false
}) {
  return <div className="admin-permission-list">{ADMIN_PAGES.map(page =>
  <label key={page.id}>
    <span>
      <b>{page.label}</b>
      <small>{page.path}</small>
    </span>
    <input type="checkbox" checked={Boolean(account.permissions?.[page.id])} disabled={readOnly || account.role === "staff"} onChange={event => onChange(page.id, event.target.checked)} />
  </label>)}</div>;
}

import StatusBadge from "../../common/StatusBadge/StatusBadge.jsx";
import EmployeeIdentity from "../../common/EmployeeIdentity/EmployeeIdentity.jsx";
import "./AccountTable.css";

export default function AccountTable({ accounts, onView, onSelect, onToggle, onEdit, onResetPassword, isSuperAdmin = false, canManageStaff = false }) {
  return <div className="admin-table-wrap admin-account-table">
    <table className="admin-table">
      <thead><tr><th>Account</th><th>Employee/Admin ID</th><th>Role</th><th>Portal</th><th>Status</th><th>Last login</th><th>Access</th></tr></thead>
      <tbody>{accounts.map(item => <tr key={item.id}>
        <td className="admin-account-name-cell"><EmployeeIdentity name={item.name} className="admin-account-name" /></td>
        <td>{item.employeeId}</td>
        <td><span className={`admin-account-role admin-account-role--${item.role}`}>{item.role.replaceAll("_", " ")}</span></td>
        <td>{item.portal === "staff-portal" ? "Staff Portal" : "Admin Portal"}</td>
        <td><StatusBadge status={item.status}>{item.status}</StatusBadge></td>
        <td>{item.lastLoginAt ? new Date(item.lastLoginAt).toLocaleString() : "Never Logged In"}</td>
        <td><div className="admin-table-actions admin-account-access-actions">
          <button type="button" className="admin-button admin-button--text" onClick={() => onView?.(item)}>View</button>
          {((isSuperAdmin && item.role !== "super_admin") || (canManageStaff && item.role === "staff")) && <button type="button" className="admin-button admin-button--text" onClick={() => onEdit?.(item)}>Edit</button>}
          {isSuperAdmin && item.role !== "super_admin" && <button type="button" className="admin-button admin-button--text" onClick={() => onResetPassword?.(item)}>Reset password</button>}
          {isSuperAdmin && item.role !== "super_admin" && <button type="button" className="admin-button admin-button--text" onClick={() => onToggle(item)}>{item.status === "active" ? "Deactivate" : "Activate"}</button>}
          {isSuperAdmin && item.role === "admin" && <button type="button" className="admin-button admin-button--text" onClick={() => onSelect(item)}>Permissions</button>}
        </div></td>
      </tr>)}</tbody>
    </table>
  </div>;
}

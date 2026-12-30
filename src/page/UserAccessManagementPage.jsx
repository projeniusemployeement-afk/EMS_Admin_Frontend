import { useEffect, useState } from "react";
import PageHeader from "../components/common/PageHeader/PageHeader.jsx";
import Modal from "../components/common/Modal/Modal.jsx";
import ConfirmDialog from "../components/common/ConfirmDialog/ConfirmDialog.jsx";
import AccountForm from "../components/access/AccountForm/AccountForm.jsx";
import AccountTable from "../components/access/AccountTable/AccountTable.jsx";
import EmptyState from "../components/common/EmptyState/EmptyState.jsx";
import PasswordResetForm from "../components/access/PasswordResetForm/PasswordResetForm.jsx";
import PagePermissions from "../components/access/PagePermissions/PagePermissions.jsx";
import { ADMIN_PAGES } from "../utils/permissionUtils.js";
import "./UserAccessManagementPage.css";
import "../components/access/PagePermissions/PagePermissions.css";

function AccountPagination({ page, pages, onPageChange }) {
  const count = Math.max(1, Number(pages) || 1), current = Math.min(count, Math.max(1, Number(page) || 1));
  const nums = count <= 6 ? Array.from({ length: count }, (_, i) => i + 1) : current <= 4 ? [1, 2, 3, 4, "end", count] : current >= count - 3 ? [1, "start", count - 3, count - 2, count - 1, count] : [1, "start", current - 1, current, current + 1, "end", count];
  return <nav className="admin-account-pagination" aria-label="User access accounts pagination"><span>Page {current} of {count}</span><div><button className="admin-button admin-button--secondary" type="button" disabled={current <= 1} onClick={() => onPageChange(current - 1)}>Previous</button>{nums.map((n, i) => typeof n === "string" ? <span className="admin-pagination-ellipsis" key={n}>{"…"}</span> : <button key={`${n}-${i}`} className={`admin-button ${n === current ? "admin-button--primary" : "admin-button--secondary"}`} type="button" aria-current={n === current ? "page" : undefined} onClick={() => onPageChange(n)}>{n}</button>)}<button className="admin-button admin-button--secondary" type="button" disabled={current >= count} onClick={() => onPageChange(current + 1)}>Next</button></div></nav>;
}

export default function UserAccessManagementPage({ accounts, createAccount, updateAccount, resetAccountPassword, isSuperAdmin, account, searchAccounts, notify }) {
  const canCreateStaff = isSuperAdmin || account?.permissions?.["user-access"] === true;
  const [creating, setCreating] = useState(false);
  const [editing, setEditing] = useState(null);
  const [selected, setSelected] = useState(null);
  const [draft, setDraft] = useState({});
  const [confirm, setConfirm] = useState(null);
  const [confirmingStatus, setConfirmingStatus] = useState(false);
  const [resetting, setResetting] = useState(null);
  const [savingPermissions, setSavingPermissions] = useState(false);
  const [query, setQuery] = useState("");
  const [portalFilter, setPortalFilter] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [departmentFilter, setDepartmentFilter] = useState("");
  const [customDepartment, setCustomDepartment] = useState("");
  const [departments, setDepartments] = useState([]);
  const [viewing, setViewing] = useState(null);
  const [accountError, setAccountError] = useState("");
  const [reloadKey, setReloadKey] = useState(0);
  const [accountPage, setAccountPage] = useState(1);
  const [accountPages, setAccountPages] = useState(1);
  const [accountTotal, setAccountTotal] = useState(0);
  const [loadingAccounts, setLoadingAccounts] = useState(false);

  useEffect(() => {
    let active = true;
    if (!searchAccounts) { setLoadingAccounts(false); return undefined; }
    setLoadingAccounts(true);
    setAccountError("");
    searchAccounts({ q: query, portal: portalFilter, status: statusFilter, department: departmentFilter === "Other" ? customDepartment.trim() : departmentFilter, page: accountPage, limit: 10 })
      .then(result => { if (active) { setAccountPages(result.pages || 1); setAccountTotal(result.total || 0); setDepartments(result.departments || []); } })
      .catch(error => { if (active) setAccountError(error.message || "Accounts could not be loaded. Check your connection and retry."); })
      .finally(() => { if (active) setLoadingAccounts(false); });
    return () => { active = false; };
  }, [searchAccounts, query, portalFilter, statusFilter, departmentFilter, customDepartment, accountPage, reloadKey]);

  function startPermissions(item) {
    if (item.role !== "admin") return;
    setSelected(item);
    setDraft(Object.fromEntries(ADMIN_PAGES.map(page => [page.id, item.permissions?.[page.id] === true])));
  }

  async function savePermissions() {
    if (!isSuperAdmin || selected?.role !== "admin" || savingPermissions) return;
    setSavingPermissions(true);
    try {
      const saved = await updateAccount(selected.id, { permissions: draft }, { onError: error => notify("error", error.message || "Permissions could not be updated. Please try again.") });
      if (!saved) return;
      const name = selected.name;
      setSelected(null);
      notify("success", `Permissions updated for ${name}.`);
    } finally {
      setSavingPermissions(false);
    }
  }

  function setAllPermissions(enabled) {
    if (isSuperAdmin) setDraft(Object.fromEntries(ADMIN_PAGES.map(page => [page.id, enabled])));
  }

  async function finishCreate(item) {
    if (!canCreateStaff || (!isSuperAdmin && item.role !== "staff")) return false;
    const saved = await createAccount(item, { onError: error => notify("error", error.message || "The account could not be created. Please try again.") });
    if (!saved) return false;
    setCreating(false);
    notify("success", item.role === "staff" ? `Staff Portal account created successfully (${saved.employeeId}). The password was not retained or delivered; share it securely.` : "Admin account created successfully. The password is no longer available in this browser; share it securely.");
    return true;
  }

  return <div className="admin-user-access-page">
    <PageHeader title="User access" description={isSuperAdmin ? "Manage administrator and Staff Portal accounts and Admin page permissions." : "Create Staff Portal employee accounts."} actionLabel={canCreateStaff ? (isSuperAdmin ? "Create Account" : "Create Staff Account") : undefined} onAction={() => setCreating(true)} />
    {!isSuperAdmin && <div className="admin-alert">You can create and edit Staff Portal account details here. Admin accounts, account status, passwords, and Admin page permissions remain reserved for the Super Admin.</div>}
    {(isSuperAdmin || canCreateStaff) && <section className="admin-card">
      <div className="admin-card-header"><div><h2>Portal accounts</h2><p>{accountTotal} accounts · passwords are never shown; the server stores password hashes.</p></div></div>
      <div className="admin-toolbar admin-account-filters"><input className="admin-filter-select" type="search" aria-label="Search accounts" placeholder="Search name, email, or employee ID" value={query} onChange={event => { setQuery(event.target.value); setAccountPage(1); }} /><select className="admin-filter-select" aria-label="Department filter" value={departmentFilter} onChange={event => { setDepartmentFilter(event.target.value); setCustomDepartment(""); setAccountPage(1); }}><option value="">All departments</option>{departments.map(department => <option key={department} value={department}>{department}</option>)}<option value="Other">Other</option></select>{departmentFilter === "Other" && <input className="admin-filter-select admin-access-custom-department" aria-label="Custom department filter" placeholder="Enter department" value={customDepartment} onChange={event => { setCustomDepartment(event.target.value); setAccountPage(1); }} />}<select className="admin-filter-select" aria-label="Portal filter" value={portalFilter} onChange={event => { setPortalFilter(event.target.value); setAccountPage(1); }}><option value="">All portals</option><option value="admin">Admin Portal</option><option value="staff">Staff Portal</option></select><select className="admin-filter-select" aria-label="Status filter" value={statusFilter} onChange={event => { setStatusFilter(event.target.value); setAccountPage(1); }}><option value="">All statuses</option><option value="active">Active</option><option value="inactive">Inactive</option></select><button className="admin-button admin-button--secondary" type="button" onClick={() => { setQuery(""); setDepartmentFilter(""); setCustomDepartment(""); setPortalFilter(""); setStatusFilter(""); setAccountPage(1); }}>Clear filters</button></div>
      {loadingAccounts && <p role="status">Loading accounts…</p>}
      {accountError && <div className="admin-alert" role="alert">{accountError} <button className="admin-button admin-button--secondary" type="button" onClick={() => setReloadKey(value => value + 1)}>Retry</button></div>}
      {!loadingAccounts && !accountError && !accounts.length ? <EmptyState title={query || portalFilter || statusFilter || departmentFilter ? "No accounts match these filters" : "No accounts available"} description={query || portalFilter || statusFilter || departmentFilter ? "Adjust the search or filters to view matching accounts." : "Accounts will appear here when they are available."} /> : !loadingAccounts && !accountError && accounts.length > 0 ? <AccountTable accounts={accounts} onView={setViewing} onSelect={startPermissions} onEdit={setEditing} onToggle={item => setConfirm(item)} onResetPassword={setResetting} isSuperAdmin={isSuperAdmin} canManageStaff={!isSuperAdmin && canCreateStaff} /> : null}
      {!loadingAccounts && accounts.length > 0 && <AccountPagination page={accountPage} pages={accountPages} onPageChange={setAccountPage} />}
    </section>}

    {viewing && <Modal title={`Account details · ${viewing.name}`} onClose={() => setViewing(null)} wide><div className="admin-account-view"><section><h3>Account Information</h3><dl>{[["Account type", viewing.role === "staff" ? "Staff" : viewing.role === "super_admin" ? "Super Admin" : "Admin"], ["Full name", viewing.name], ["Employee/Admin ID", viewing.employeeId || viewing.loginId], ["Account status", viewing.status]].map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value || "Not provided"}</dd></div>)}</dl></section><section><h3>Contact Information</h3><dl>{[["Work email", viewing.email], ["Phone", viewing.phone]].map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value || "Not provided"}</dd></div>)}</dl></section><section><h3>Employment Information</h3><dl>{[["Department", viewing.department], ["Designation", viewing.designation], ["Work location", viewing.workLocation], ["Joining date", viewing.joinedDate]].map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value || "Not provided"}</dd></div>)}</dl></section><section><h3>Portal and Access Information</h3><dl><div><dt>Portal</dt><dd>{viewing.portal === "staff-portal" ? "Staff Portal" : "Admin Portal"}</dd></div>{viewing.role === "admin" && <div className="admin-account-permissions"><dt>Page permissions</dt><dd>{ADMIN_PAGES.filter(page => viewing.permissions?.[page.id]).map(page => page.label).join(", ") || "None"}</dd></div>}</dl></section><section><h3>Login Information</h3><dl><div><dt>Last login</dt><dd>{viewing.lastLoginAt ? new Date(viewing.lastLoginAt).toLocaleString() : "Never logged in"}</dd></div></dl></section></div><div className="admin-form-actions"><button type="button" className="admin-button admin-button--secondary" onClick={() => setViewing(null)}>Close</button></div></Modal>}

    {selected && selected.role === "admin" && <Modal title={`Page permissions · ${selected.name}`} onClose={() => setSelected(null)}>
      <p className="admin-permission-intro">Review and save the Admin Portal pages this account can access.</p>
      {isSuperAdmin && <div className="admin-permission-actions">
        <button type="button" className="admin-button admin-button--secondary" onClick={() => setAllPermissions(true)}>Select all</button>
        <button type="button" className="admin-button admin-button--secondary" onClick={() => setAllPermissions(false)}>Clear all</button>
      </div>}
      <PagePermissions account={{ ...selected, permissions: draft }} readOnly={!isSuperAdmin} onChange={(pageId, enabled) => setDraft(current => ({ ...current, [pageId]: enabled }))} />
      <div className="admin-permission-summary">
        <b>{Object.values(draft).filter(Boolean).length} of {ADMIN_PAGES.length} pages enabled</b>
        <small>{ADMIN_PAGES.filter(page => draft[page.id]).map(page => page.label).join(" · ") || "No admin pages enabled"}</small>
      </div>
      <div className="admin-form-actions">
        <button type="button" className="admin-button admin-button--secondary" onClick={() => setSelected(null)}>Close</button>
        {isSuperAdmin && <button type="button" className="admin-button admin-button--primary" onClick={savePermissions} disabled={savingPermissions}>{savingPermissions ? "Saving permissions…" : "Save permissions"}</button>}
      </div>
    </Modal>}

    {creating && canCreateStaff && <Modal title={isSuperAdmin ? "Create Account" : "Create Staff Account"} onClose={() => setCreating(false)} wide>
      <AccountForm accounts={accounts} staffOnly={!isSuperAdmin} onCancel={() => setCreating(false)} onSave={finishCreate} />
    </Modal>}

    {editing && (isSuperAdmin || (canCreateStaff && editing.role === "staff")) && <Modal title={`Edit account · ${editing.name}`} onClose={() => setEditing(null)} wide>
      <AccountForm initial={editing} accounts={accounts} statusReadOnly={!isSuperAdmin} onCancel={() => setEditing(null)} onSave={async item => {
        const saved = await updateAccount(editing.id, item, { onError: error => notify("error", error.message || "Account details could not be updated. Please try again.") });
        if (!saved) return false;
        setEditing(null);
        notify("success", "Account details updated successfully.");
        return true;
      }} />
    </Modal>}

    {resetting && isSuperAdmin && <Modal title={`Reset password · ${resetting.name}`} onClose={() => setResetting(null)}>
      <PasswordResetForm accountName={resetting.name} onCancel={() => setResetting(null)} onSave={async details => {
        const saved = await resetAccountPassword(resetting.id, details, { onError: error => notify("error", error.message || "The password could not be reset. Please try again.") });
        if (!saved) return false;
        setResetting(null);
        notify("success", "Password reset successfully. Share the new password through an approved secure process; it is not retained by this page.");
        return true;
      }} />
    </Modal>}

    {confirm && isSuperAdmin && <ConfirmDialog
      title={`${confirm.status === "active" ? "Deactivate" : "Activate"} account?`}
      message={`${confirm.name} (${confirm.employeeId || confirm.email}) will be ${confirm.status === "active" ? "deactivated" : "reactivated"}. ${confirm.role === "staff" ? "This changes access to the separate Staff Portal." : "This changes access to the Admin Portal."}`}
      confirmLabel={confirm.status === "active" ? "Confirm Deactivation" : "Reactivate Account"}
      danger={confirm.status === "active"}
      busy={confirmingStatus}
      onCancel={() => setConfirm(null)}
      onConfirm={async () => {
        if (!isSuperAdmin || confirmingStatus) return;
        setConfirmingStatus(true);
        try {
          const nextStatus = confirm.status === "active" ? "inactive" : "active";
          const saved = await updateAccount(confirm.id, { status: nextStatus }, { onError: error => notify("error", error.message || "The account status could not be updated. Please try again.") });
          if (!saved) return;
          notify("success", nextStatus === "inactive" ? "Account deactivated successfully." : "Account reactivated successfully.");
          setConfirm(null);
        } finally {
          setConfirmingStatus(false);
        }
      }}
    />}
  </div>;
}




import { useEffect, useState } from "react";
import PageHeader from "../components/common/PageHeader/PageHeader.jsx";
import Modal from "../components/common/Modal/Modal.jsx";
import ConfirmDialog from "../components/common/ConfirmDialog/ConfirmDialog.jsx";
import AccountForm from "../components/access/AccountForm/AccountForm.jsx";
import AccountTable from "../components/access/AccountTable/AccountTable.jsx";
import PasswordResetForm from "../components/access/PasswordResetForm/PasswordResetForm.jsx";
import PagePermissions from "../components/access/PagePermissions/PagePermissions.jsx";
import { ADMIN_PAGES } from "../utils/permissionUtils.js";
import "./UserAccessManagementPage.css";
import "../components/access/PagePermissions/PagePermissions.css";

export default function UserAccessManagementPage({ accounts, createAccount, updateAccount, resetAccountPassword, isSuperAdmin, account, searchAccounts, loadActivity, timeZone = "Asia/Kolkata" }) {
  const canCreateStaff = isSuperAdmin || account?.permissions?.["user-access"] === true;
  const [creating, setCreating] = useState(false);
  const [editing, setEditing] = useState(null);
  const [selected, setSelected] = useState(null);
  const [draft, setDraft] = useState({});
  const [confirm, setConfirm] = useState(null);
  const [resetting, setResetting] = useState(null);
  const [feedback, setFeedback] = useState("");
  const [query, setQuery] = useState("");
  const [roleFilter, setRoleFilter] = useState("");
  const [portalFilter, setPortalFilter] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [accountPage, setAccountPage] = useState(1);
  const [accountPages, setAccountPages] = useState(1);
  const [accountTotal, setAccountTotal] = useState(0);
  const [loadingAccounts, setLoadingAccounts] = useState(false);
  const [activity, setActivity] = useState([]);
  const [activityFilter, setActivityFilter] = useState({ account: "", action: "", from: "", to: "" });
  const [activityError, setActivityError] = useState("");
  const [activityPage, setActivityPage] = useState(1);
  const [activityPages, setActivityPages] = useState(1);
  const [activityLoading, setActivityLoading] = useState(false);

  useEffect(() => {
    let active = true;
    setLoadingAccounts(true);
    searchAccounts?.({ q: query, role: roleFilter, portal: portalFilter, status: statusFilter, page: accountPage })
      ?.then(result => { if (active) { setAccountPages(result.pages || 1); setAccountTotal(result.total || 0); } })
      .catch(() => {})
      .finally(() => { if (active) setLoadingAccounts(false); });
    return () => { active = false; };
  }, [searchAccounts, query, roleFilter, portalFilter, statusFilter, accountPage]);

  useEffect(() => {
    if (!isSuperAdmin || !loadActivity) return;
    let active = true;
    setActivityLoading(true); setActivityError("");
    loadActivity({ ...activityFilter, page: activityPage }).then(result => { if (active) { setActivity(result.items); setActivityPages(result.pagination?.pages || 1); } }).catch(error => { if (active) setActivityError(error.message || "Activity history could not be loaded."); }).finally(() => { if (active) setActivityLoading(false); });
    return () => { active = false; };
  }, [isSuperAdmin, loadActivity, activityFilter, activityPage]);

  function startPermissions(item) {
    if (item.role !== "admin") return;
    setFeedback("");
    setSelected(item);
    setDraft(Object.fromEntries(ADMIN_PAGES.map(page => [page.id, item.permissions?.[page.id] === true])));
  }

  async function savePermissions() {
    if (!isSuperAdmin || selected?.role !== "admin") return;
    const saved = await updateAccount(selected.id, { permissions: draft });
    if (!saved) return;
    setSelected(null);
    setFeedback(`Permissions updated for ${selected.name}.`);
  }

  function setAllPermissions(enabled) {
    if (isSuperAdmin) setDraft(Object.fromEntries(ADMIN_PAGES.map(page => [page.id, enabled])));
  }

  async function finishCreate(item) {
    if (!canCreateStaff || (!isSuperAdmin && item.role !== "staff")) return false;
    const saved = await createAccount(item);
    if (!saved) return false;
    setCreating(false);
    setFeedback(item.role === "staff"
      ? `Staff Portal account created with Employee ID ${saved.employeeId}. The server stored a password hash; the initial password was not retained in this browser or delivered to the employee.`
      : "Admin account created. The server stored a password hash; the initial password is no longer available in this browser.");
    return true;
  }

  return <div className="admin-user-access-page">
    <PageHeader title="User access" description={isSuperAdmin ? "Manage administrator and Staff Portal accounts and Admin page permissions." : "Create Staff Portal employee accounts."} actionLabel={canCreateStaff ? (isSuperAdmin ? "Create Account" : "Create Staff Account") : undefined} onAction={() => { setFeedback(""); setCreating(true); }} />
    {!isSuperAdmin && <div className="admin-alert">You can create and edit Staff Portal account details here. Admin accounts, account status, passwords, and Admin page permissions remain reserved for the Super Admin.</div>}
    <div className="admin-alert">Manage portal accounts and permissions here. Share initial passwords with employees through an approved secure process.</div>
    {feedback && <p className="admin-form-success admin-access-feedback" role="status">{feedback}</p>}
    {(isSuperAdmin || canCreateStaff) && <section className="admin-card">
      <div className="admin-card-header"><div><h2>Portal accounts</h2><p>{accountTotal} accounts Â· passwords are never shown; the server stores password hashes.</p></div></div>
      <div className="admin-toolbar admin-account-filters"><input className="admin-filter-select" type="search" aria-label="Search accounts" placeholder="Search name, email, or employee ID" value={query} onChange={event => { setQuery(event.target.value); setAccountPage(1); }} /><select className="admin-filter-select" aria-label="Role filter" value={roleFilter} onChange={event => { setRoleFilter(event.target.value); setAccountPage(1); }}><option value="">All roles</option><option value="super_admin">Super Admin</option><option value="admin">Admin</option><option value="staff">Staff</option></select><select className="admin-filter-select" aria-label="Portal filter" value={portalFilter} onChange={event => { setPortalFilter(event.target.value); setAccountPage(1); }}><option value="">All portals</option><option value="admin">Admin Portal</option><option value="staff">Staff Portal</option></select><select className="admin-filter-select" aria-label="Status filter" value={statusFilter} onChange={event => { setStatusFilter(event.target.value); setAccountPage(1); }}><option value="">All statuses</option><option value="active">Active</option><option value="inactive">Inactive</option></select><button className="admin-button admin-button--secondary" type="button" onClick={() => { setQuery(""); setRoleFilter(""); setPortalFilter(""); setStatusFilter(""); setAccountPage(1); }}>Clear filters</button></div>
      {loadingAccounts && <p role="status">Loading accountsâ€¦</p>}
      <AccountTable accounts={accounts} onSelect={startPermissions} onEdit={setEditing} onToggle={setConfirm} onResetPassword={setResetting} isSuperAdmin={isSuperAdmin} canManageStaff={!isSuperAdmin && canCreateStaff} />
      <div className="admin-toolbar"><button className="admin-button admin-button--secondary" disabled={accountPage <= 1} onClick={() => setAccountPage(page => page - 1)}>Previous</button>{Array.from({ length: accountPages }, (_, index) => index + 1).map(number => <button key={number} className={`admin-button ${number === accountPage ? "admin-button--primary" : "admin-button--secondary"}`} aria-current={number === accountPage ? "page" : undefined} onClick={() => setAccountPage(number)}>{number}</button>)}<button className="admin-button admin-button--secondary" disabled={accountPage >= accountPages} onClick={() => setAccountPage(page => page + 1)}>Next</button><span>Page {accountPage} of {accountPages}</span></div>
    </section>}

    {isSuperAdmin && <section className="admin-card admin-account-activity"><div className="admin-card-header"><div><h2>Account activity</h2><p>Administrative actions recorded by the server.</p></div></div><div className="admin-toolbar"><select className="admin-filter-select" aria-label="Activity account" value={activityFilter.account} onChange={event => { setActivityFilter(value => ({ ...value, account: event.target.value })); setActivityPage(1); }}><option value="">All accounts</option>{accounts.map(item => <option key={item.id} value={item.id}>{item.name} ({item.employeeId || item.email})</option>)}</select><select className="admin-filter-select" aria-label="Activity action" value={activityFilter.action} onChange={event => { setActivityFilter(value => ({ ...value, action: event.target.value })); setActivityPage(1); }}><option value="">All actions</option><option value="user.created">Account created</option><option value="user.permissions_changed">Permissions updated</option><option value="user.password_reset">Password reset</option><option value="user.status_changed">Status changed</option></select><input className="admin-filter-select" type="date" aria-label="Activity from date" value={activityFilter.from} onChange={event => { setActivityFilter(value => ({ ...value, from: event.target.value })); setActivityPage(1); }} /><input className="admin-filter-select" type="date" aria-label="Activity to date" value={activityFilter.to} onChange={event => { setActivityFilter(value => ({ ...value, to: event.target.value })); setActivityPage(1); }} /><button className="admin-button admin-button--secondary" onClick={() => { setActivityFilter({ account: "", action: "", from: "", to: "" }); setActivityPage(1); }}>Clear</button></div>{activityLoading && <p role="status">Loading account activityâ€¦</p>}{activityError && <p className="admin-form-error" role="alert">{activityError}</p>}{activity.length ? <div className="admin-account-activity-list">{activity.map(item => <article key={item.id}><strong>{({ "user.created": "Account created", "user.role_changed": "Role changed", "user.permissions_changed": "Permissions updated", "user.password_reset": "Password reset", "user.status_changed": "Account status changed" })[item.action] || item.action}</strong><span>{item.performedBy?.name || "Former administrator"} Â· Account {item.targetAccountId}</span><time dateTime={item.occurredAt}>{new Date(item.occurredAt).toLocaleString("en-IN", { timeZone })}</time><small>{JSON.stringify(item.details || {})}</small></article>)}</div> : !activityLoading && <p>No account activity matches these filters.</p>}<div className="admin-toolbar"><button className="admin-button admin-button--secondary" disabled={activityPage <= 1} onClick={() => setActivityPage(page => page - 1)}>Previous</button>{Array.from({ length: activityPages }, (_, index) => index + 1).map(number => <button key={number} className={`admin-button ${number === activityPage ? "admin-button--primary" : "admin-button--secondary"}`} aria-current={number === activityPage ? "page" : undefined} onClick={() => setActivityPage(number)}>{number}</button>)}<button className="admin-button admin-button--secondary" disabled={activityPage >= activityPages} onClick={() => setActivityPage(page => page + 1)}>Next</button><span>Page {activityPage} of {activityPages}</span></div></section>}

    {selected && selected.role === "admin" && <Modal title={`Page permissions Â· ${selected.name}`} onClose={() => setSelected(null)}>
      <p className="admin-permission-intro">Review and save the Admin Portal pages this account can access.</p>
      {isSuperAdmin && <div className="admin-permission-actions">
        <button type="button" className="admin-button admin-button--secondary" onClick={() => setAllPermissions(true)}>Select all</button>
        <button type="button" className="admin-button admin-button--secondary" onClick={() => setAllPermissions(false)}>Clear all</button>
      </div>}
      <PagePermissions account={{ ...selected, permissions: draft }} readOnly={!isSuperAdmin} onChange={(pageId, enabled) => setDraft(current => ({ ...current, [pageId]: enabled }))} />
      <div className="admin-permission-summary">
        <b>{Object.values(draft).filter(Boolean).length} of {ADMIN_PAGES.length} pages enabled</b>
        <small>{ADMIN_PAGES.filter(page => draft[page.id]).map(page => page.label).join(" Â· ") || "No admin pages enabled"}</small>
      </div>
      <div className="admin-form-actions">
        <button type="button" className="admin-button admin-button--secondary" onClick={() => setSelected(null)}>Close</button>
        {isSuperAdmin && <button type="button" className="admin-button admin-button--primary" onClick={savePermissions}>Save permissions</button>}
      </div>
    </Modal>}

    {creating && canCreateStaff && <Modal title={isSuperAdmin ? "Create Account" : "Create Staff Account"} onClose={() => setCreating(false)} wide>
      <AccountForm accounts={accounts} staffOnly={!isSuperAdmin} onCancel={() => setCreating(false)} onSave={finishCreate} />
    </Modal>}

    {editing && (isSuperAdmin || (canCreateStaff && editing.role === "staff")) && <Modal title={`Edit account Â· ${editing.name}`} onClose={() => setEditing(null)} wide>
      <AccountForm initial={editing} accounts={accounts} statusReadOnly={!isSuperAdmin} onCancel={() => setEditing(null)} onSave={async item => {
        if (!await updateAccount(editing.id, item)) return false;
        setEditing(null);
        setFeedback(`Account details saved for ${item.name}.`);
        return true;
      }} />
    </Modal>}

    {resetting && isSuperAdmin && <Modal title={`Reset password Â· ${resetting.name}`} onClose={() => setResetting(null)}>
      <PasswordResetForm accountName={resetting.name} onCancel={() => setResetting(null)} onSave={async details => {
        if (!await resetAccountPassword(resetting.id, details)) return false;
        setResetting(null);
        setFeedback(`Password reset for ${resetting.name}. The new password was not retained or delivered by this page; provide it through an approved secure process.`);
        return true;
      }} />
    </Modal>}

    {confirm && isSuperAdmin && <ConfirmDialog
      title={`${confirm.status === "active" ? "Deactivate" : "Activate"} account?`}
      message={`${confirm.name} (${confirm.employeeId || confirm.email}) will be ${confirm.status === "active" ? "deactivated" : "reactivated"}. ${confirm.role === "staff" ? "This changes access to the separate Staff Portal." : "This changes access to the Admin Portal."}`}
      confirmLabel={confirm.status === "active" ? "Confirm Deactivation" : "Reactivate Account"}
      danger={confirm.status === "active"}
      onCancel={() => setConfirm(null)}
      onConfirm={async () => {
        if (isSuperAdmin && !await updateAccount(confirm.id, { status: confirm.status === "active" ? "inactive" : "active" })) return;
        setConfirm(null);
      }}
    />}
  </div>;
}

import { useState } from "react";
import PageHeader from "../components/common/PageHeader/PageHeader.jsx";
import Modal from "../components/common/Modal/Modal.jsx";
import ConfirmDialog from "../components/common/ConfirmDialog/ConfirmDialog.jsx";
import AccountForm from "../components/access/AccountForm/AccountForm.jsx";
import AccountTable from "../components/access/AccountTable/AccountTable.jsx";
import PasswordResetForm from "../components/access/PasswordResetForm/PasswordResetForm.jsx";
import PagePermissions from "../components/access/PagePermissions/PagePermissions.jsx";
import { ADMIN_PAGES } from "../utils/permissionUtils.js";
import "../components/access/PagePermissions/PagePermissions.css";

export default function UserAccessManagementPage({ accounts, createAccount, updateAccount, resetAccountPassword, isSuperAdmin, account }) {
  const canCreateStaff = isSuperAdmin || account?.permissions?.["user-access"] === true;
  const [creating, setCreating] = useState(false);
  const [editing, setEditing] = useState(null);
  const [selected, setSelected] = useState(null);
  const [draft, setDraft] = useState({});
  const [confirm, setConfirm] = useState(null);
  const [resetting, setResetting] = useState(null);
  const [feedback, setFeedback] = useState("");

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

  return <>
    <PageHeader title="User access" description={isSuperAdmin ? "Manage administrator and Staff Portal accounts and Admin page permissions." : "Create Staff Portal employee accounts."} actionLabel={canCreateStaff ? (isSuperAdmin ? "Create Account" : "Create Staff Account") : undefined} onAction={() => { setFeedback(""); setCreating(true); }} />
    {!isSuperAdmin && <div className="admin-alert">You can create and edit Staff Portal account details here. Admin accounts, account status, passwords, and Admin page permissions remain reserved for the Super Admin.</div>}
    <div className="admin-alert">Manage portal accounts and permissions here. Share initial passwords with employees through an approved secure process.</div>
    {feedback && <p className="admin-form-success admin-access-feedback" role="status">{feedback}</p>}
    {(isSuperAdmin || canCreateStaff) && <section className="admin-card">
      <div className="admin-card-header"><div><h2>Portal accounts</h2><p>{accounts.length} accounts · passwords are never shown; the server stores password hashes.</p></div></div>
      <AccountTable accounts={accounts} onSelect={startPermissions} onEdit={setEditing} onToggle={setConfirm} onResetPassword={setResetting} isSuperAdmin={isSuperAdmin} canManageStaff={!isSuperAdmin && canCreateStaff} />
    </section>}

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
        {isSuperAdmin && <button type="button" className="admin-button admin-button--primary" onClick={savePermissions}>Save permissions</button>}
      </div>
    </Modal>}

    {creating && canCreateStaff && <Modal title={isSuperAdmin ? "Create Account" : "Create Staff Account"} onClose={() => setCreating(false)} wide>
      <AccountForm accounts={accounts} staffOnly={!isSuperAdmin} onCancel={() => setCreating(false)} onSave={finishCreate} />
    </Modal>}

    {editing && (isSuperAdmin || (canCreateStaff && editing.role === "staff")) && <Modal title={`Edit account · ${editing.name}`} onClose={() => setEditing(null)} wide>
      <AccountForm initial={editing} accounts={accounts} statusReadOnly={!isSuperAdmin} onCancel={() => setEditing(null)} onSave={async item => {
        if (!await updateAccount(editing.id, item)) return false;
        setEditing(null);
        setFeedback(`Account details saved for ${item.name}.`);
        return true;
      }} />
    </Modal>}

    {resetting && isSuperAdmin && <Modal title={`Reset password · ${resetting.name}`} onClose={() => setResetting(null)}>
      <PasswordResetForm accountName={resetting.name} onCancel={() => setResetting(null)} onSave={async details => {
        if (!await resetAccountPassword(resetting.id, details)) return false;
        setResetting(null);
        setFeedback(`Password reset for ${resetting.name}. The new password was not retained or delivered by this page; provide it through an approved secure process.`);
        return true;
      }} />
    </Modal>}

    {confirm && isSuperAdmin && <ConfirmDialog
      title={`${confirm.status === "active" ? "Deactivate" : "Activate"} account?`}
      message={`${confirm.name}'s account will be ${confirm.status === "active" ? "deactivated" : "activated"}. ${confirm.role === "staff" ? "This changes access to the separate Staff Portal." : "This changes access to the Admin Portal."}`}
      confirmLabel={confirm.status === "active" ? "Deactivate" : "Activate"}
      danger={confirm.status === "active"}
      onCancel={() => setConfirm(null)}
      onConfirm={async () => {
        if (isSuperAdmin && !await updateAccount(confirm.id, { status: confirm.status === "active" ? "inactive" : "active" })) return;
        setConfirm(null);
      }}
    />}
  </>;
}

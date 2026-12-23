import { useEffect, useRef, useState } from "react";
import { reserveAccountIdentity } from "../../../services/api.js";
import { validateAccount } from "../../../utils/validationUtils.js";
import { buildAccountCreatePayload } from "../../../utils/accountPayload.js";
import { ADMIN_PAGES } from "../../../utils/permissionUtils.js";
import PagePermissions from "../PagePermissions/PagePermissions.jsx";
import "./AccountForm.css";
const DEPARTMENTS = ["Administration", "People Operations", "Engineering", "Finance", "Customer Success", "Sales"];
const DESIGNATIONS = ["Software Developer", "Machine Learning Engineer", "Data Scientist", "AI Engineer", "Web Developer", "UI/UX Designer", "HR Executive", "Project Manager", "Intern", "Administrator", "Other"];
const blank = {
  name: "",
  department: "",
  designation: "",
  joinedDate: "",
  phone: "",
  workLocation: "",
  role: "admin",
  status: "active",
  permissions: {},
  password: "",
  confirmPassword: ""
};
export default function AccountForm({
  accounts,
  onSave,
  onCancel,
  initial,
  staffOnly = false,
  statusReadOnly = false
}) {
  const editing = Boolean(initial);
  const [form, setForm] = useState(() => {
    if (!initial) return { ...blank, role: staffOnly ? "staff" : "admin" };
    return {
      ...blank, ...initial,
      department: DEPARTMENTS.includes(initial.department) ? initial.department : "Other",
      customDepartment: DEPARTMENTS.includes(initial.department) ? "" : initial.department,
      designation: DESIGNATIONS.includes(initial.designation) ? initial.designation : "Other",
      customDesignation: DESIGNATIONS.includes(initial.designation) ? "" : initial.designation,
      joinedDate: initial.joinedDate || "",
      phone: initial.phone || "",
      workLocation: initial.workLocation || "",
      permissions: Object.fromEntries(ADMIN_PAGES.map(page => [page.id, initial.permissions?.[page.id] === true])),
      password: "", confirmPassword: ""
    };
  });
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const [reviewing, setReviewing] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [identity, setIdentity] = useState(() => initial ? { employeeId: initial.employeeId || "", email: initial.email || "" } : null);
  const [identityLoading, setIdentityLoading] = useState(false);
  const [identityError, setIdentityError] = useState("");
  const reservationRequest = useRef(0);
  const change = key => event => setForm(current => ({
    ...current,
    [key]: event.target.value
  }));
  function review(event) {
    event.preventDefault();
    if (saving) return;
    setError("");
    const message = validateAccount(form, accounts, {
      editing
    });
    if (message) return setError(message);
    setReviewing(true);
  }
  async function submitReviewed() {
    if (saving) return;
    const safe = {
      name: form.name.trim(),
      ...(editing ? { email: form.email.trim().toLowerCase() } : {}),
      department: (form.department === "Other" ? form.customDepartment : form.department).trim(),
      designation: (form.designation === "Other" ? form.customDesignation : form.designation).trim(),
      joinedDate: form.joinedDate || "",
      phone: form.phone.trim(),
      ...(!editing || form.workLocation !== (initial.workLocation || "") ? { workLocation: form.workLocation.trim() } : {}),
      ...(!editing ? { role: staffOnly ? "staff" : form.role, status: form.status, permissions: staffOnly ? {} : form.role === "admin" ? form.permissions ?? {} : {} } : (!statusReadOnly ? { status: form.status } : {}))
    };
    setSaving(true);
    try {
      const payload = editing ? { ...safe, ...(initial.role !== form.role ? { role: form.role } : {}) } : buildAccountCreatePayload({ ...safe, password: form.password });
      const saved = await onSave(payload);
      if (saved !== false) { setForm(blank); setReviewing(false); }
    } finally {
      setSaving(false);
    }
  }
  const passwordOk = form.password.length >= 12 && /[a-z]/.test(form.password) && /[A-Z]/.test(form.password) && /\d/.test(form.password) && /[^A-Za-z0-9]/.test(form.password);
  const passwordMatch = !!form.confirmPassword && form.password === form.confirmPassword;
  async function requestIdentity(name = form.name, role = form.role) {
    if (editing) return;
    const normalizedName = name.trim();
    if (!normalizedName || !normalizedName.normalize("NFKD").replace(/[\u0300-\u036f]/g, "").split(/\s+/)[0]?.replace(/[^a-z0-9]/gi, "")) {
      reservationRequest.current += 1;
      setIdentity(null);
      setIdentityLoading(false);
      setIdentityError("");
      return;
    }
    const requestId = ++reservationRequest.current;
    setIdentity(null);
    setIdentityLoading(true);
    setIdentityError("");
    try {
      const reserved = await reserveAccountIdentity(role, normalizedName);
      if (reservationRequest.current === requestId) setIdentity(reserved);
    } catch (reason) {
      if (reservationRequest.current === requestId) setIdentityError(reason.message || "Could not generate the account ID. Try again.");
    } finally {
      if (reservationRequest.current === requestId) setIdentityLoading(false);
    }
  }
  function changeRole(event) {
    const role = event.target.value;
    setForm(current => ({ ...current, role }));
    setIdentity(null);
    setIdentityError("");
    if (!editing && form.name.trim()) void requestIdentity(form.name, role);
  }
  return <><form className="admin-form admin-account-form" onSubmit={review}>
  {editing && <div className="admin-alert">Edit account details. Passwords are not viewable or editable here.</div>}
  <div className="admin-form-grid">
      <label className="admin-field">Full name<input value={form.name} onChange={event => { change("name")(event); reservationRequest.current += 1; setIdentity(null); setIdentityLoading(false); setIdentityError(""); }} onBlur={event => { if (event.currentTarget.value.trim()) void requestIdentity(event.currentTarget.value); }} required />
    </label>
    {!editing && <>
      <label className="admin-field">Employee/Admin ID<input className="admin-generated-input" value={identity?.employeeId || (identityLoading ? "Generating ID…" : "Enter a valid name to generate ID")} readOnly aria-label="Automatically generated employee or admin ID" aria-busy={identityLoading} /></label>
      <label className="admin-field">Work email<input className="admin-generated-input" value={identity?.email || (identityLoading ? "Generating email…" : "")} readOnly aria-label="Automatically generated work email" aria-busy={identityLoading} /></label>
    </>}
    {editing && <><label className="admin-field">Work email<input type="email" autoComplete="email" value={form.email || ""} onChange={change("email")} required /></label><label className="admin-field">Employee/Admin ID<input className="admin-generated-input" value={(initial.employeeId || "").toUpperCase()} readOnly /></label></>}
    <label className="admin-field">Department<select value={form.department} onChange={change("department")} required><option value="">Choose department</option>{form.department && !DEPARTMENTS.includes(form.department) && <option value={form.department}>{form.department}</option>}{DEPARTMENTS.map(value => <option key={value} value={value}>{value}</option>)}</select></label>
    <label className="admin-field">Designation<select value={form.designation} onChange={change("designation")} required><option value="">Choose designation</option>{DESIGNATIONS.map(value => <option key={value} value={value}>{value}</option>)}</select></label>
    {form.designation === "Other" && <label className="admin-field">Custom designation<input value={form.customDesignation || ""} onChange={change("customDesignation")} required /></label>}
    <label className="admin-field">Date of Joining<input type="date" value={form.joinedDate || ""} onChange={change("joinedDate")} required={!editing && form.role === "staff"} /><small>{form.role === "staff" ? "Required for employee accounts." : "Optional for Admin accounts."}</small></label>
    <label className="admin-field">Phone number<input type="tel" inputMode="numeric" autoComplete="tel" value={form.phone || ""} onChange={event => setForm(current => ({ ...current, phone: event.target.value.replace(/\D/g, "").slice(0, 10) }))} maxLength="10" minLength="10" pattern="\d{10}" title="Enter exactly 10 digits." required aria-invalid={Boolean(form.phone && !/^\d{10}$/.test(form.phone))} /><small>Enter exactly 10 digits.</small></label>
    <label className="admin-field">Work location<input value={form.workLocation || ""} maxLength="120" onChange={change("workLocation")} placeholder="Enter work location if available" /></label>
    {editing ? <label className="admin-field">Role{statusReadOnly ? <input className="admin-generated-input" value={form.role === "staff" ? "Staff" : "Admin"} readOnly /> : <select value={form.role} onChange={changeRole}><option value="admin">Admin</option><option value="staff">Staff</option></select>}</label> : !staffOnly && <label className="admin-field">Role<select value={form.role} onChange={changeRole}>
        {!staffOnly && <option value="admin">Admin</option>}
        <option value="staff">Staff</option>
      </select>
    </label>}
    {identityError && !editing && <p className="admin-form-error admin-account-form__identity-error" role="alert">{identityError}</p>}
    <label className="admin-field">Account status{editing && statusReadOnly ? <input className="admin-generated-input" value={form.status === "active" ? "Active" : "Inactive"} readOnly /> : <select value={form.status} onChange={change("status")}>
        <option value="active">Active</option>
        <option value="inactive">Inactive</option>
      </select>}
    </label>{!editing && <>
    <label className="admin-field">Initial password<span className="admin-account-password-control"><input type={showPassword ? "text" : "password"} autoComplete="new-password" value={form.password} onChange={change("password")} minLength="12" required /><button type="button" onClick={() => setShowPassword(value => !value)} aria-pressed={showPassword}>{showPassword ? "Hide" : "Show"}</button></span>
        <small className={passwordOk ? "admin-password-good" : "admin-password-hint"}>{passwordOk ? "Password meets strength rules." : "At least 12 characters with uppercase, lowercase, a number and a symbol."}</small>
      </label>
      <label className="admin-field">Confirm initial password<span className="admin-account-password-control"><input type={showConfirmPassword ? "text" : "password"} autoComplete="new-password" value={form.confirmPassword} onChange={change("confirmPassword")} required /><button type="button" onClick={() => setShowConfirmPassword(value => !value)} aria-pressed={showConfirmPassword}>{showConfirmPassword ? "Hide" : "Show"}</button></span>
        <small className={passwordMatch ? "admin-password-good" : "admin-password-hint"}>{passwordMatch ? "Passwords match." : "Enter the same password again."}</small>
      </label>
    </>}</div>{!editing && !staffOnly && form.role === "admin" && <section className="admin-account-permissions" aria-labelledby="new-admin-permissions-heading"><h3 id="new-admin-permissions-heading">Admin page permissions</h3><p>Choose the pages this Admin account can access. You can change these later.</p><PagePermissions account={{ ...form, role: "admin" }} onChange={(pageId, enabled) => setForm(current => ({ ...current, permissions: { ...current.permissions, [pageId]: enabled } }))} /></section>}{!editing && (staffOnly || form.role === "staff") && <p className="admin-form-hint" role="note">Staff accounts use the separate Staff Portal.</p>}{error && <p className="admin-form-error" role="alert">{error}</p>}<div className="admin-form-actions">
    <button type="button" className="admin-button admin-button--secondary" onClick={onCancel}>Cancel</button>
    <button className="admin-button admin-button--primary" type="submit" disabled={saving}>{editing ? "Review changes" : "Review account"}</button>
  </div>
</form>{reviewing && <div className="admin-modal-backdrop" role="presentation"><section className="admin-modal admin-account-review-modal" role="dialog" aria-modal="true" aria-labelledby="account-review-title"><div className="admin-modal-header"><h2 id="account-review-title">Review account details</h2><button type="button" className="admin-account-review-close" aria-label="Close account review" disabled={saving} onClick={() => setReviewing(false)}>×</button></div><div className="admin-account-review-grid">{[["Name", form.name], ["Department", form.department], ["Designation", form.designation], ["Work location", form.workLocation?.trim() || "Not provided"], ["Phone", form.phone], ["Work email", identity?.email || form.email], ["Account role", form.role], ["Status", form.status], ["Date of joining", form.joinedDate || "Not provided"]].map(([label, value]) => <div className="admin-account-review-field" key={label}><small>{label}</small><b>{value || "Not provided"}</b></div>)}</div><p className="admin-form-hint admin-account-review-hint">Password is hidden in this review.</p>{error && <p role="alert" className="admin-form-error admin-account-review-error">{error}</p>}<div className="admin-form-actions admin-account-review-actions"><button type="button" className="admin-button admin-button--secondary" disabled={saving} onClick={() => setReviewing(false)}>Back to edit</button><button type="button" className="admin-button admin-button--primary" disabled={saving} onClick={submitReviewed}>{saving ? editing ? "Saving changes…" : "Creating account…" : editing ? "Confirm changes" : "Confirm and create account"}</button></div></section></div>}</>;
}

import { useState } from "react";
import "./PasswordResetForm.css";

export default function PasswordResetForm({ accountName, onCancel, onSave }) {
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const meetsRequirements = password.length >= 12 && /[a-z]/.test(password) && /[A-Z]/.test(password) && /\d/.test(password) && /[^A-Za-z0-9]/.test(password);

  async function submit(event) {
    event.preventDefault();
    if (saving) return;
    if (!meetsRequirements) return setError("Use at least 12 characters with uppercase, lowercase, a number and a symbol.");
    if (password !== confirmPassword) return setError("Passwords do not match.");
    setError("");
    setSaving(true);
    try {
      const saved = await onSave({ password, confirmPassword });
      if (saved !== false) { setPassword(""); setConfirmPassword(""); }
    } catch (reason) { setError(reason.message || "The password could not be reset."); }
    finally { setSaving(false); }
  }

  return <form className="admin-form admin-password-reset-form" onSubmit={submit}>
    <p>Set a new password for <b>{accountName}</b>. The password is stored as a hash and is not delivered by this portal; share it through your approved process.</p>
    <label className="admin-field">New password<span className="admin-login-password"><input type={showPassword ? "text" : "password"} autoComplete="new-password" value={password} onChange={event => setPassword(event.target.value)} minLength="12" maxLength="128" required /><button type="button" onClick={() => setShowPassword(value => !value)} aria-pressed={showPassword}>{showPassword ? "Hide" : "Show"}</button></span></label>
    <small className={meetsRequirements ? "admin-password-good" : "admin-password-hint"}>{meetsRequirements ? "Password meets strength rules." : "At least 12 characters with uppercase, lowercase, a number and a symbol."}</small>
    <label className="admin-field">Confirm new password<span className="admin-login-password"><input type={showConfirm ? "text" : "password"} autoComplete="new-password" value={confirmPassword} onChange={event => setConfirmPassword(event.target.value)} minLength="12" maxLength="128" required /><button type="button" onClick={() => setShowConfirm(value => !value)} aria-pressed={showConfirm}>{showConfirm ? "Hide" : "Show"}</button></span></label>
    {error && <p className="admin-form-error" role="alert">{error}</p>}
    <div className="admin-form-actions"><button type="button" className="admin-button admin-button--secondary" onClick={onCancel} disabled={saving}>Cancel</button><button type="submit" className="admin-button admin-button--primary" disabled={saving}>{saving ? "Updating password..." : "Reset password"}</button></div>
  </form>;
}

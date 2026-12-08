import { useState } from "react";
import projeniusLogo from "../../../assets/images/branding/projenius-logo.png";
import "./InitialSuperAdminSetup.css";

const emptyForm = { name: "", loginId: "", employeeId: "", email: "", password: "", confirmPassword: "" };

export default function InitialSuperAdminSetup({ theme = "light", onToggleTheme, setupRequired, loading, error, onRetry, onRegister }) {
  const [form, setForm] = useState(emptyForm);
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState("");
  const update = key => event => setForm(current => ({ ...current, [key]: event.target.value }));

  async function submit(event) {
    event.preventDefault();
    setFormError("");
    if (form.password !== form.confirmPassword) { setFormError("Passwords do not match."); return; }
    setSubmitting(true);
    try { await onRegister(form); }
    catch (reason) { setFormError(reason.message || "Initial setup could not be completed."); }
    finally { setSubmitting(false); }
  }

  return <main className="admin-login-shell" data-theme={theme}>
    <section className="admin-login-card admin-initial-setup-card">
      <button type="button" className="admin-login-theme-toggle" onClick={onToggleTheme} aria-label={`Switch to ${theme === "dark" ? "light" : "dark"} theme`} aria-pressed={theme === "dark"}><svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">{theme === "dark" ? <><circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M4.9 4.9l1.4 1.4m11.4 11.4 1.4 1.4M2 12h2m16 0h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/></> : <path d="M20.5 15.5A8.5 8.5 0 0 1 8.5 3.5 8.5 8.5 0 1 0 20.5 15.5Z"/>}</svg></button>
      <img className="admin-login-logo" src={projeniusLogo} alt="ProJenius Innovation Technology Private Limited" />
      <span className="admin-eyebrow">PROJENIUS · ADMIN PORTAL</span>
      <h1>Initial administrator setup</h1>
      <p>Create the first Super Admin account for this organization. This one-time form is available only until setup is complete.</p>
      {loading && <p role="status">Checking setup availability…</p>}
      {error && <div className="admin-form-error" role="alert">{error} <button type="button" className="admin-setup-retry" onClick={onRetry}>Try again</button></div>}
      {!loading && !error && !setupRequired && <div className="admin-form-success" role="status"><strong>Initial setup is already complete.</strong><span>Public Super Admin registration is closed. Sign in with your administrator account.</span><a className="admin-button admin-button--primary" href="/login" data-admin-link>Go to sign in</a></div>}
      {!loading && !error && setupRequired && <>
        {formError && <p className="admin-form-error" role="alert">{formError}</p>}
        <form className="admin-login-form" onSubmit={submit}>
          <label className="admin-field">Full name<input autoComplete="name" value={form.name} onChange={update("name")} maxLength="120" required /></label>
          <label className="admin-field">Login ID<input autoComplete="username" value={form.loginId} onChange={update("loginId")} maxLength="80" required /></label>
          <label className="admin-field">Employee ID<input value={form.employeeId} onChange={update("employeeId")} maxLength="80" required /></label>
          <label className="admin-field">Email address<input type="email" autoComplete="email" value={form.email} onChange={update("email")} maxLength="254" required /></label>
          <label className="admin-field">Password<span className="admin-login-password"><input type={showPassword ? "text" : "password"} autoComplete="new-password" value={form.password} onChange={update("password")} minLength="12" maxLength="128" required aria-describedby="initial-password-hint" /><button type="button" aria-pressed={showPassword} onClick={() => setShowPassword(value => !value)}>{showPassword ? "Hide" : "Show"}</button></span></label>
          <small id="initial-password-hint" className="admin-password-hint">Use at least 12 characters with letters and numbers.</small>
          <label className="admin-field">Confirm password<span className="admin-login-password"><input type={showConfirm ? "text" : "password"} autoComplete="new-password" value={form.confirmPassword} onChange={update("confirmPassword")} minLength="12" maxLength="128" required /><button type="button" aria-pressed={showConfirm} onClick={() => setShowConfirm(value => !value)}>{showConfirm ? "Hide" : "Show"}</button></span></label>
          <button className="admin-button admin-button--primary" type="submit" disabled={submitting}>{submitting ? "Creating account…" : "Create Super Admin account"}</button>
        </form>
        <small>This creates one administrator only. No Staff or regular Admin registration is available here.</small>
      </>}
      <a className="admin-initial-setup-back" href="/login" data-admin-link>Return to administrator sign in</a>
    </section>
  </main>;
}

import { useState } from "react";
import projeniusLogo from "../../../assets/images/branding/projenius-logo.png";
import "./LoginForm.css";

export default function LoginForm({ onLogin, theme = "light", onToggleTheme, loading = false, setupRequired = false, setupStatusLoading = false, setupStatusError = "", onRetrySetupStatus }) {
  const [loginId, setLoginId] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(event) {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      await onLogin(loginId.trim(), password);
    } catch (reason) {
      setError(reason.message || "Unable to sign in. Check your connection and credentials.");
    } finally {
      setBusy(false);
    }
  }

  return <section className="admin-login-card">
    <button type="button" className="admin-login-theme-toggle" onClick={onToggleTheme} aria-label={`Switch to ${theme === "dark" ? "light" : "dark"} theme`} aria-pressed={theme === "dark"} title={`Switch to ${theme === "dark" ? "light" : "dark"} theme`}><svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">{theme === "dark" ? <><circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M4.9 4.9l1.4 1.4m11.4 11.4 1.4 1.4M2 12h2m16 0h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/></> : <path d="M20.5 15.5A8.5 8.5 0 0 1 8.5 3.5 8.5 8.5 0 1 0 20.5 15.5Z"/>}</svg></button>
    <img className="admin-login-logo" src={projeniusLogo} alt="ProJenius Innovation Technology Private Limited" />
    <span className="admin-eyebrow">PROJENIUS · ADMIN PORTAL</span>
    <h1>Welcome to your workspace</h1>
    <p>Sign in with your assigned administrator ID or work email.</p>
    {error && <p className="admin-form-error" role="alert">{error}</p>}
    <form className="admin-login-form" onSubmit={submit}>
      <label className="admin-field">Admin ID or work email<input autoComplete="username" value={loginId} onChange={event => setLoginId(event.target.value)} required /></label>
      <label className="admin-field">Password<span className="admin-login-password"><input type={showPassword ? "text" : "password"} autoComplete="current-password" value={password} onChange={event => setPassword(event.target.value)} required /><button type="button" aria-pressed={showPassword} onClick={() => setShowPassword(value => !value)}>{showPassword ? "Hide" : "Show"}</button></span></label>
      <button className="admin-button admin-button--primary" type="submit" disabled={busy || loading}>{busy || loading ? "Signing in…" : "Sign in"}</button>
    </form>
    {setupRequired && <a className="admin-initial-setup-link" href="/initial-setup" data-admin-link>First time here? Create the initial Super Admin account.</a>}
    {setupStatusError && <p className="admin-form-error" role="status">{setupStatusError} <button type="button" className="admin-setup-retry" onClick={onRetrySetupStatus}>Retry</button></p>}
    <small>Your credentials are protected and are not stored in this browser.</small>
  </section>;
}

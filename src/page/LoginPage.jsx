import LoginForm from "../components/auth/LoginForm/LoginForm.jsx";
import "../components/auth/LoginForm/LoginForm.css";
export default function LoginPage({
  onLogin,
  theme,
  onToggleTheme,
  loading,
  setupRequired,
  setupStatusLoading,
  setupStatusError,
  onRetrySetupStatus
}) {
  return <main className="admin-login-shell" data-theme={theme}>
  <LoginForm onLogin={onLogin} theme={theme} onToggleTheme={onToggleTheme} loading={loading} setupRequired={setupRequired} setupStatusLoading={setupStatusLoading} setupStatusError={setupStatusError} onRetrySetupStatus={onRetrySetupStatus} />
</main>;
}

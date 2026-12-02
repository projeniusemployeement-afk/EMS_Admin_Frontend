import Navbar from "../Navbar/Navbar.jsx";
import Sidebar from "../Sidebar/Sidebar.jsx";
import Footer from "../Footer/Footer.jsx";
import "./Layout.css";
export default function Layout({
  children,
  routes,
  path,
  account,
  profilePhotoUrl,
  accounts,
  onSelectAccount,
  onLogout,
  pendingLeaveCount = 0,
  unreadNotificationCount = 0,
  refreshUnreadNotifications,
  theme = "light",
  onToggleTheme
}) {
  return <div className="admin-app-shell" data-theme={theme}>
  <Navbar account={account} profilePhotoUrl={profilePhotoUrl} accounts={accounts} onSelectAccount={onSelectAccount} onLogout={onLogout} theme={theme} onToggleTheme={onToggleTheme} unreadNotificationCount={unreadNotificationCount} refreshUnreadNotifications={refreshUnreadNotifications} />
  <div className="admin-shell-body">
    <Sidebar routes={routes} path={path} account={account} profilePhotoUrl={profilePhotoUrl} pendingLeaveCount={pendingLeaveCount} unreadNotificationCount={unreadNotificationCount} />
    <main className="admin-main">
      <div className="admin-main-inner">{children}</div>
      <Footer />
    </main>
  </div>
</div>;
}

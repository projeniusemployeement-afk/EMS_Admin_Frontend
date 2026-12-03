import { useCallback, useEffect, useRef, useState } from "react";
import projeniusLogo from "../../../assets/images/branding/projenius-logo.png";
import ConfirmDialog from "../ConfirmDialog/ConfirmDialog.jsx";
import { adminApi } from "../../../services/api.js";
import "./Navbar.css";

const allowedDestinations = new Set(["/leave", "/calendar", "/attendance", "/employees"]);

export default function Navbar({ account, profilePhotoUrl, onLogout, theme = "light", onToggleTheme, unreadNotificationCount = 0, refreshUnreadNotifications }) {
  const canViewNotifications = account?.role === "super_admin" || account?.permissions?.notifications === true;
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [latestNotifications, setLatestNotifications] = useState([]);
  const [notificationsLoading, setNotificationsLoading] = useState(false);
  const [logoutConfirmOpen, setLogoutConfirmOpen] = useState(false);
  const notificationRef = useRef(null);
  const refreshLatest = useCallback(async () => {
    setNotificationsLoading(true);
    try {
      const result = await adminApi.request("/notifications?page=1&limit=5", { includeMeta: true });
      setLatestNotifications(result?.data || []);
    } catch { setLatestNotifications([]); }
    finally { setNotificationsLoading(false); }
  }, []);

  useEffect(() => {
    if (!notificationsOpen) return undefined;
    refreshLatest();
    const timer = window.setInterval(refreshLatest, 20000);
    return () => window.clearInterval(timer);
  }, [notificationsOpen, refreshLatest]);

  useEffect(() => {
    const close = event => { if (!notificationRef.current?.contains(event.target)) setNotificationsOpen(false); };
    document.addEventListener("mousedown", close);
    return () => document.removeEventListener("mousedown", close);
  }, []);

  async function openNotification(item) {
    setNotificationsOpen(false);
    if (item.read) return;
    setLatestNotifications(current => current.map(row => row.id === item.id ? { ...row, read: true } : row));
    try {
      await adminApi.request(`/notifications/${item.id}/read`, { method: "PATCH", body: {} });
      await refreshUnreadNotifications?.();
    } catch { refreshLatest(); }
  }

  return <header className="admin-topbar">
    <a className="admin-brand" href="/home" data-admin-link>
      <img className="admin-brand-logo" src={projeniusLogo} alt="ProJenius Innovation Technology Private Limited" />
      <span>ProJenius <small>ADMIN PORTAL</small></span>
    </a>
    <div className="admin-topbar-right">
      <span className="admin-role-switch">{account?.role?.replaceAll("_", " ")} &#183; {account?.name}</span>
      {canViewNotifications && <div className="admin-notification-bell-wrap" ref={notificationRef}>
        <button type="button" className="admin-notification-bell" aria-label={`Notifications, ${unreadNotificationCount} unread`} aria-expanded={notificationsOpen} onClick={() => setNotificationsOpen(value => !value)}><svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M18 9a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9"/><path d="M10 21h4"/></svg>{unreadNotificationCount > 0 && <i>{unreadNotificationCount > 99 ? "99+" : unreadNotificationCount}</i>}</button>
        {notificationsOpen && <div className="admin-notification-popover" role="dialog" aria-label="Latest notifications">
          <div className="admin-notification-popover-heading"><b>Notifications</b><span>{unreadNotificationCount} unread</span></div>
          {notificationsLoading && !latestNotifications.length ? <p className="admin-notification-popover-empty">Loading…</p> : latestNotifications.length ? <div className="admin-notification-popover-list">{latestNotifications.map(item => <a key={item.id} href={allowedDestinations.has(item.actionUrl) ? item.actionUrl : "/notifications"} data-admin-link className={`admin-notification-popover-item ${item.read ? "is-read" : "is-unread"}`} onClick={() => openNotification(item)}>
            <span className="admin-notification-popover-icon" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M18 9a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9"/><path d="M10 21h4"/></svg></span>
            <span className="admin-notification-popover-copy"><b>{item.title}</b><small>{item.body}</small><time>{new Intl.DateTimeFormat("en-IN", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Kolkata" }).format(new Date(item.time))}</time></span>
            {!item.read && <i className="admin-notification-popover-dot" />}
          </a>)}</div> : <p className="admin-notification-popover-empty">No notifications yet.</p>}
          <a href="/notifications" data-admin-link className="admin-notification-popover-all" onClick={() => setNotificationsOpen(false)}>View all notifications</a>
        </div>}
      </div>}
      <button type="button" className="admin-theme-toggle" onClick={onToggleTheme} aria-label={`Switch to ${theme === "dark" ? "light" : "dark"} theme`} aria-pressed={theme === "dark"} title={`Switch to ${theme === "dark" ? "light" : "dark"} theme`}>
        <span aria-hidden="true">{theme === "dark" ? "\u2600" : "\u263E"}</span>
      </button>
      <a className="admin-avatar" href="/profile" data-admin-link title="My profile" aria-label="Open My Profile">
        {profilePhotoUrl ? <img src={profilePhotoUrl} alt="" /> : <span aria-hidden="true">{account?.name?.split(" ").map(part => part[0]).slice(0, 2).join("") || "A"}</span>}
      </a>
      <button className="admin-signout" type="button" title="Sign out" aria-label="Sign out" onClick={() => setLogoutConfirmOpen(true)}>
        <svg aria-hidden="true" viewBox="0 0 24 24" fill="none"><path d="M10 5H5v14h5M14 8l4 4-4 4m4-4H9" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" /></svg>
      </button>
    </div>
    {logoutConfirmOpen && <ConfirmDialog title="Sign out?" message="Are you sure you want to sign out of the Admin Portal?" confirmLabel="Sign out" danger onCancel={() => setLogoutConfirmOpen(false)} onConfirm={() => { setLogoutConfirmOpen(false); onLogout?.(); }} />}
  </header>;
}

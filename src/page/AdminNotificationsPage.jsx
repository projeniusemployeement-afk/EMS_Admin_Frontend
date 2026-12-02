import { useCallback, useEffect, useState } from "react";
import { adminApi, getAll } from "../services/api.js";
import "../components/notifications/AdminNotifications.css";

const icons = { leave: "▣", calendar: "▦", attendance: "◷", employee: "♙", system: "♧" };
const destinations = new Set(["/leave", "/calendar", "/attendance", "/employees"]);

export default function AdminNotificationsPage({ navigate, refreshUnreadNotifications }) {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [deletingAll, setDeletingAll] = useState(false);

  const refresh = useCallback(async () => {
    try {
      setItems(await getAll("/notifications"));
      setError("");
    } catch (requestError) {
      setError(requestError.message || "Notifications could not be loaded.");
    } finally { setLoading(false); }
  }, []);

  useEffect(() => {
    refresh();
    const timer = window.setInterval(refresh, 20000);
    return () => window.clearInterval(timer);
  }, [refresh]);

  const unreadCount = items.filter(item => !item.read).length;
  async function markRead(item) {
    if (item.read) return;
    setItems(current => current.map(row => row.id === item.id ? { ...row, read: true } : row));
    try {
      await adminApi.request(`/notifications/${item.id}/read`, { method: "PATCH", body: {} });
      await refreshUnreadNotifications();
    } catch (requestError) {
      setError(requestError.message || "Notification could not be marked as read.");
      refresh();
    }
  }
  async function markAllRead() {
    if (!unreadCount) return;
    setItems(current => current.map(item => ({ ...item, read: true })));
    try {
      await adminApi.request("/notifications/read-all", { method: "PATCH", body: {} });
      await refreshUnreadNotifications();
    } catch (requestError) {
      setError(requestError.message || "Notifications could not be marked as read.");
      refresh();
    }
  }
  async function deleteItem(item) {
    if (!window.confirm(`Delete notification “${item.title}”?`)) return;
    const previous = items;
    setItems(current => current.filter(row => row.id !== item.id));
    try {
      await adminApi.request(`/notifications/${encodeURIComponent(item.id)}`, { method: "DELETE" });
      await refreshUnreadNotifications();
    } catch (requestError) {
      setItems(previous);
      setError(requestError.message || "Notification could not be deleted.");
    }
  }
  async function deleteAll() {
    if (!items.length || !window.confirm(`Delete all ${items.length} notifications for your account? This cannot be undone.`)) return;
    setDeletingAll(true); setError(""); setNotice("");
    try {
      await adminApi.request("/notifications", { method: "DELETE" });
      setItems([]);
      await refreshUnreadNotifications?.();
      setNotice("All notifications for this account were deleted.");
    } catch (requestError) { setError(requestError.message || "Notifications could not be deleted."); }
    finally { setDeletingAll(false); }
  }
  function openNotification(item) {
    markRead(item);
    if (destinations.has(item.actionUrl)) navigate(item.actionUrl);
  }

  return <section className="admin-notifications-page">
    <header className="admin-notifications-heading">
      <h1>Notifications</h1>
      <span className="admin-notifications-unread">{unreadCount} unread</span>
      <button type="button" className="admin-notifications-mark-all" onClick={markAllRead} disabled={!unreadCount}>Mark all as read</button>
      <button type="button" className="admin-button admin-button--danger admin-notifications-delete-all" onClick={deleteAll} disabled={!items.length || deletingAll}>{deletingAll ? "Deleting…" : "Delete all"}</button>
    </header>
    {notice && <p className="admin-notifications-success" role="status">{notice}</p>}
    {error && <p className="admin-notifications-error" role="alert">{error}</p>}
    {loading ? <p className="admin-notifications-empty" role="status">Loading notifications…</p> : items.length ? <div className="admin-notification-list">{items.map(item => <article key={item.id} className={`admin-notification-row ${item.read ? "is-read" : "is-unread"}`}>
      <span className={`admin-notification-icon admin-notification-icon--${item.kind}`} aria-hidden="true">{icons[item.kind] || icons.system}</span>
      <div className="admin-notification-content">
        <h2>{item.title}</h2>
        <p>{item.body}</p>
        <time dateTime={item.time}>{new Intl.DateTimeFormat("en-IN", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Kolkata" }).format(new Date(item.time))}</time>
      </div>
      <span className={`admin-notification-read-indicator ${item.read ? "is-read" : "is-unread"}`} aria-label={item.read ? "Read" : "Unread"} title={item.read ? "Read" : "Unread"} />
      {destinations.has(item.actionUrl) && <button type="button" className="admin-notification-open" onClick={() => openNotification(item)}>Open</button>}
      {!item.read && <button type="button" className="admin-notification-open" onClick={() => markRead(item)}>Mark read</button>}
      <button type="button" className="admin-notification-open" aria-label={`Delete ${item.title}`} onClick={() => deleteItem(item)}>Delete</button>
    </article>)}</div> : <p className="admin-notifications-empty">No notifications yet.</p>}
  </section>;
}

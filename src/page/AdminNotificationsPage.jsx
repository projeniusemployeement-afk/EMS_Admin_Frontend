import { useCallback, useEffect, useState } from "react";
import { adminApi, getAll } from "../services/api.js";
import "../components/notifications/AdminNotifications.css";

const notificationIcons = {
  leave: <><path d="M6 3h9l4 4v14H6z"/><path d="M14 3v5h5M9 12h7M9 16h7"/></>,
  calendar: <><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M16 3v4M8 3v4M3 10h18"/></>,
  attendance: <><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></>,
  employee: <><circle cx="9" cy="8" r="3"/><path d="M3 20c0-3.5 2.5-5.5 6-5.5s6 2 6 5.5M16 5.5a3 3 0 0 1 0 5.8M18 14c2 .7 3 2.6 3 5"/></>,
  system: <><circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 8h.01"/></>
};
const destinations = new Set(["/leave", "/calendar", "/attendance", "/employees"]);

export default function AdminNotificationsPage({ navigate, refreshUnreadNotifications, notify }) {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [deletingAll, setDeletingAll] = useState(false);
  const [selected, setSelected] = useState(() => new Set());
  const [deletingSelected, setDeletingSelected] = useState(false);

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
  const selectedCount = items.filter(item => selected.has(item.id)).length;
  function selectAll() { setSelected(new Set(items.map(item => item.id))); }
  function deselectAll() { setSelected(new Set()); }
  async function markUnread(item) {
    if (!item.read) return;
    setItems(current => current.map(row => row.id === item.id ? { ...row, read: false } : row));
    try { await adminApi.request(`/notifications/${encodeURIComponent(item.id)}/unread`, { method: "PATCH", body: {} }); await refreshUnreadNotifications(); notify?.("success", "Notification marked as unread."); }
    catch (requestError) { setError(requestError.message || "Notification could not be marked as unread."); notify?.("error", requestError.message || "Notification could not be marked as unread."); refresh(); }
  }
  async function markRead(item) {
    if (item.read) return;
    setItems(current => current.map(row => row.id === item.id ? { ...row, read: true } : row));
    try {
      await adminApi.request(`/notifications/${item.id}/read`, { method: "PATCH", body: {} });
      await refreshUnreadNotifications();
      notify?.("success", "Notification marked as read.");
      notify?.("success", "Notification marked as read.");
    } catch (requestError) {
      setError(requestError.message || "Notification could not be marked as read.");
      notify?.("error", requestError.message || "Notification could not be marked as read.");
      refresh();
    }
  }
  async function markAllRead() {
    if (!unreadCount) return;
    setItems(current => current.map(item => ({ ...item, read: true })));
    try {
      await adminApi.request("/notifications/read-all", { method: "PATCH", body: {} });
      await refreshUnreadNotifications();
      notify?.("success", "All notifications marked as read.");
      notify?.("success", "All notifications marked as read.");
    } catch (requestError) {
      setError(requestError.message || "Notifications could not be marked as read.");
      notify?.("error", requestError.message || "Notifications could not be marked as read.");
      refresh();
    }
  }
  async function deleteItem(item) {
    if (!window.confirm(`Delete notification Ã¢â‚¬Å“${item.title}Ã¢â‚¬Â?`)) return;
    const previous = items;
    setItems(current => current.filter(row => row.id !== item.id));
    try {
      await adminApi.request(`/notifications/${encodeURIComponent(item.id)}`, { method: "DELETE" });
      await refreshUnreadNotifications();
      notify?.("success", "Notification deleted.");
    } catch (requestError) {
      setItems(previous);
      setError(requestError.message || "Notification could not be deleted.");
      notify?.("error", requestError.message || "Notification could not be deleted.");
    }
  }
  async function deleteAll() {
    if (!items.length || !window.confirm(`Delete all ${items.length} notifications for your account? This cannot be undone.`)) return;
    setDeletingAll(true); setError("");
    try {
      await adminApi.request("/notifications", { method: "DELETE" });
      setItems([]);
      await refreshUnreadNotifications?.();
      notify?.("success", "All notifications deleted.");
    } catch (requestError) { setError(requestError.message || "Notifications could not be deleted."); notify?.("error", requestError.message || "Notifications could not be deleted."); }
    finally { setDeletingAll(false); }
  }
  async function deleteSelected() {
    const ids = items.filter(item => selected.has(item.id)).map(item => item.id);
    if (!ids.length || deletingSelected || !window.confirm(`Delete ${ids.length} selected notification${ids.length === 1 ? "" : "s"}? This cannot be undone.`)) return;
    setDeletingSelected(true); setError("");
    try {
      const result = await adminApi.request("/notifications/selected/delete", { method: "POST", body: { ids } });
      setItems(current => current.filter(item => !ids.includes(item.id)));
      setSelected(new Set());
      await refreshUnreadNotifications?.();
      notify?.("success", `${result?.deleted || 0} selected notification${result?.deleted === 1 ? "" : "s"} deleted.`);
    } catch (requestError) { setError(requestError.message || "Selected notifications could not be deleted."); notify?.("error", requestError.message || "Selected notifications could not be deleted."); }
    finally { setDeletingSelected(false); }
  }
  function openNotification(item) {
    markRead(item);
    if (destinations.has(item.actionUrl)) navigate(item.actionUrl);
  }

  return <section className="admin-notifications-page">
    <header className="admin-notifications-heading">
      <div className="admin-notifications-title"><h1>Notifications</h1><p>Stay informed about important workspace activities.</p></div>
      <div className="admin-notifications-summary"><span className="admin-notifications-unread">{unreadCount} unread</span><span className="admin-notifications-selected">{selectedCount} selected</span></div>
      <div className="admin-notifications-actions">
        <button type="button" className="admin-notifications-action" onClick={selectAll} disabled={!items.length || selectedCount === items.length}>Select All</button>
        <button type="button" className="admin-notifications-action" onClick={deselectAll} disabled={!selectedCount}>Deselect All</button>
        <button type="button" className="admin-notifications-action is-destructive" onClick={deleteSelected} disabled={!selectedCount || deletingSelected}>{deletingSelected ? "Deleting..." : `Delete Selected${selectedCount ? ` (${selectedCount})` : ""}`}</button>
        <button type="button" className="admin-notifications-action is-primary" onClick={markAllRead} disabled={!unreadCount}>Mark All as Read</button>
        <button type="button" className="admin-notifications-action is-destructive" onClick={deleteAll} disabled={!items.length || deletingAll}>{deletingAll ? "Deleting…" : "Delete All"}</button>
      </div>
    </header>
    {error && <p className="admin-notifications-error" role="alert">{error}</p>}
    {loading ? <p className="admin-notifications-empty" role="status">Loading notifications...</p> : items.length ? <div className="admin-notification-list">{items.map(item => <article key={item.id} className={`admin-notification-row ${item.read ? "is-read" : "is-unread"} ${selected.has(item.id) ? "is-selected" : ""}`}>
      <label className="admin-notification-select"><input type="checkbox" checked={selected.has(item.id)} onChange={() => setSelected(current => { const next = new Set(current); next.has(item.id) ? next.delete(item.id) : next.add(item.id); return next; })} aria-label={`Select ${item.title}`} /></label>
      <span className={`admin-notification-icon admin-notification-icon--${item.kind}`} aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">{notificationIcons[item.kind] || notificationIcons.system}</svg></span>
      <div className="admin-notification-content">
        <h2>{item.title}</h2>
        <p>{item.body}</p>
        <time dateTime={item.time}>{new Intl.DateTimeFormat("en-IN", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Kolkata" }).format(new Date(item.time))}</time>
      </div>
      <div className="admin-notification-primary-actions"><span className={`admin-notification-read-indicator ${item.read ? "is-read" : "is-unread"}`} aria-label={item.read ? "Read" : "Unread"} title={item.read ? "Read" : "Unread"} />{destinations.has(item.actionUrl) && <button type="button" className="admin-notification-open" onClick={() => openNotification(item)}>Open</button>}</div>
      <div className="admin-notification-secondary-actions">{item.read ? <button type="button" className="admin-notification-open" onClick={() => markUnread(item)}>Mark as Unread</button> : <button type="button" className="admin-notification-open" onClick={() => markRead(item)}>Mark as Read</button>}<button type="button" className="admin-notification-open admin-notification-delete" onClick={() => deleteItem(item)}>Delete</button></div>
    </article>)}</div> : <p className="admin-notifications-empty">No notifications yet.</p>}
  </section>;
}

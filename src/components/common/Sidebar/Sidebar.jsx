import "./Sidebar.css";
const glyphs = {
  Notifications: "♧",
  Home: "⌂",
  Dashboard: "▦",
  Employees: "♙",
  Attendance: "◷",
  "Leave requests": "▤",
  Calendar: "▦",
  Reports: "▥",
  "My profile": "◌",
  Settings: "⚙",
  "User access": "♧"
};
export default function Sidebar({
  routes,
  path,
  account,
  profilePhotoUrl,
  pendingLeaveCount = 0,
  unreadNotificationCount = 0
}) {
  const groups = [...new Set(routes.map(route => route.group))];
  return <aside className="admin-sidebar">
  <div className="admin-sidebar-caption">MAIN MENU</div>{groups.map(group =>
  <div className="admin-nav-group" key={group}>
    <span className="admin-nav-group-title">{group}</span>{routes.filter(route => route.group === group).map(route =>
    <a key={route.path} href={route.path} data-admin-link className={`admin-nav-link ${path === route.path ? "admin-nav-link--active" : ""}`}>
      <span className="admin-nav-icon">{route.label === "Notifications" ? <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M18 9a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9"/><path d="M10 21h4"/></svg> : glyphs[route.label] ?? "·"}</span>{route.label}{route.path === "/leave" && pendingLeaveCount > 0 && <i className="admin-nav-count">{pendingLeaveCount}</i>}{route.path === "/notifications" && unreadNotificationCount > 0 && <i className="admin-nav-count">{unreadNotificationCount > 99 ? "99+" : unreadNotificationCount}</i>}</a>)}</div>)}<div className="admin-sidebar-bottom">
    <div className="admin-sidebar-user">
      <span className="admin-sidebar-avatar">{profilePhotoUrl ? <img src={profilePhotoUrl} alt="" /> : account?.name?.split(" ").map(part => part[0]).slice(0, 2).join("")}</span>
      <span>
        <b>{account?.name}</b>
        <small>{account?.role?.replaceAll("_", " ")}</small>
      </span>
    </div>
    <div className="admin-sidebar-version">Version 1.0</div>
  </div>
</aside>;
}

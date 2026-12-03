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
glyphs.Notifications = "\u{1F514}";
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
      <span className="admin-nav-icon">{glyphs[route.label] ?? "·"}</span>{route.label}{route.path === "/leave" && pendingLeaveCount > 0 && <i className="admin-nav-count">{pendingLeaveCount}</i>}{route.path === "/notifications" && unreadNotificationCount > 0 && <i className="admin-nav-count">{unreadNotificationCount > 99 ? "99+" : unreadNotificationCount}</i>}</a>)}</div>)}<div className="admin-sidebar-bottom">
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

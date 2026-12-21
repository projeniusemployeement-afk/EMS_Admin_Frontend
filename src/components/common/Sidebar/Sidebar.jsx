import "./Sidebar.css";

const iconPaths = {
  Notifications: <><path d="M18 9a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9"/><path d="M10 21h4"/></>,
  Home: <><path d="m3 10 9-7 9 7"/><path d="M5 9v11h14V9M9 20v-7h6v7"/></>,
  Dashboard: <><rect x="3" y="3" width="8" height="8" rx="1"/><rect x="13" y="3" width="8" height="5" rx="1"/><rect x="13" y="10" width="8" height="11" rx="1"/><rect x="3" y="13" width="8" height="8" rx="1"/></>,
  Employees: <><circle cx="9" cy="8" r="3"/><path d="M3 20c0-3.5 2.5-5.5 6-5.5s6 2 6 5.5M16 5.5a3 3 0 0 1 0 5.8M18 14c2 .7 3 2.6 3 5"/></>,
  Attendance: <><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></>,
  "Attendance Summary": <><path d="M4 19V5M10 19V9M16 19V3M22 19H2"/><path d="m4 13 5-4 5 2 7-7"/></>,
  "Leave requests": <><path d="M6 3h9l4 4v14H6z"/><path d="M14 3v5h5M9 12h7M9 16h7"/></>,
  Calendar: <><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M16 3v4M8 3v4M3 10h18"/></>,
  Reports: <><path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/></>,
  "Employee Work Reports": <><path d="M7 3h10l4 4v14H7z"/><path d="M16 3v5h5M10 12h7M10 16h7"/><path d="M3 7v14"/></>,
  "My profile": <><circle cx="12" cy="8" r="4"/><path d="M4 21c.5-4 3.2-6 8-6s7.5 2 8 6"/></>,
  Settings: <><circle cx="12" cy="12" r="3"/><path d="M19 13.5a7 7 0 0 0 0-3l2-1.5-2-3.5-2.4 1a7 7 0 0 0-2.6-1.5L13.5 2h-3L10 5a7 7 0 0 0-2.6 1.5L5 5.5 3 9l2 1.5a7 7 0 0 0 0 3L3 15l2 3.5 2.4-1a7 7 0 0 0 2.6 1.5l.5 3h3l.5-3a7 7 0 0 0 2.6-1.5l2.4 1 2-3.5z"/></>,
  "User access": <><circle cx="9" cy="8" r="3"/><path d="M3 20c0-3.5 2.5-5.5 6-5.5 2 0 3.5.6 4.6 1.7M16 18h6M19 15v6"/></>,
  "Support Requests": <><path d="M4 5h16v11H9l-5 4z"/><path d="M8 9h8M8 12h5"/></>
};

export default function Sidebar({ routes, path, account, profilePhotoUrl, pendingLeaveCount = 0, unreadNotificationCount = 0 }) {
  const groups = [...new Set(routes.map(route => route.group))];
  return <aside className="admin-sidebar">
    <div className="admin-sidebar-caption">MAIN MENU</div>
    {groups.map(group => <div className="admin-nav-group" key={group}>
      <span className="admin-nav-group-title">{group}</span>
      {routes.filter(route => route.group === group).map(route => <a key={route.path} href={route.path} data-admin-link className={`admin-nav-link ${path === route.path ? "admin-nav-link--active" : ""}`}>
        <span className="admin-nav-icon"><svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">{iconPaths[route.label]}</svg></span>
        {route.label}
        {route.path === "/leave" && pendingLeaveCount > 0 && <i className="admin-nav-count">{pendingLeaveCount}</i>}
        {route.path === "/notifications" && unreadNotificationCount > 0 && <i className="admin-nav-count">{unreadNotificationCount > 99 ? "99+" : unreadNotificationCount}</i>}
      </a>)}
    </div>)}
    <div className="admin-sidebar-bottom">
      <div className="admin-sidebar-user">
        <span className="admin-sidebar-avatar">{profilePhotoUrl ? <img src={profilePhotoUrl} alt="" /> : account?.name?.split(" ").map(part => part[0]).slice(0, 2).join("")}</span>
        <span><b>{account?.name}</b><small>{account?.role?.replaceAll("_", " ")}</small></span>
      </div>
    </div>
  </aside>;
}

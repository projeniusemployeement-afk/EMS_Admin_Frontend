import PageHeader from "../components/common/PageHeader/PageHeader.jsx";
import StatusBadge from "../components/common/StatusBadge/StatusBadge.jsx";
import { canAccessPage } from "../utils/permissionUtils.js";
import { toDateKey } from "../utils/dateUtils.js";
import { formatTime12Hour } from "../utils/timeFormat.js";
import "../components/home/HomePage.css";

const quickActions = [
  ["Employees", "/employees", "View and update employee records", "employees", "People"],
  ["Attendance", "/attendance", "Review daily check-ins", "attendance", "Clock"],
  ["Leave requests", "/leave", "Review time-off requests", "leave", "Leave"],
  ["Calendar", "/calendar", "Plan and publish events", "calendar", "Calendar"],
  ["Reports", "/reports", "Explore attendance insights", "reports", "Reports"]
];

const quickActionIcons = {
  People: <><circle cx="9" cy="8" r="3"/><path d="M3 20c0-3.5 2.5-5.5 6-5.5s6 2 6 5.5M16 5.5a3 3 0 0 1 0 5.8M18 14c2 .7 3 2.6 3 5"/></>,
  Clock: <><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></>,
  Leave: <><path d="M6 3h9l4 4v14H6z"/><path d="M14 3v5h5M9 12h7M9 16h7"/></>,
  Calendar: <><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M16 3v4M8 3v4M3 10h18"/></>,
  Reports: <><path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/></>
};

export default function HomePage({ account, leaves, events }) {
  const today = toDateKey();
  const canReviewLeave = canAccessPage(account, "leave");
  const actions = quickActions.filter(([, , , permission]) => canAccessPage(account, permission));
  const pendingLeaves = leaves.filter(item => item.status === "Pending");
  const pendingItems = [
    ...(canReviewLeave && pendingLeaves.length ? [{ label: "Leave requests awaiting review", count: pendingLeaves.length, href: "/leave" }] : [])
  ];
  const upcoming = events
    .filter(item => item.status === "Published" && item.endDate >= today)
    .sort((a, b) => a.startDate.localeCompare(b.startDate))
    .slice(0, 4);

  return <>
    <PageHeader
      eyebrow="ADMIN WORKSPACE"
      title={`Welcome back, ${account.name.split(" ")[0]}`}
      description="Your people operations starting point for today."
    />

    <section className="admin-card admin-home-actions">
      <div className="admin-card-header">
        <div><h2>Quick actions</h2><p>Go straight to a common admin task.</p></div>
      </div>
      {actions.length ? <div className="admin-home-action-grid">
        {actions.map(([label, href, description, , icon]) => <a className="admin-home-action" href={href} data-admin-link key={href}>
          <span className="admin-home-action-icon" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">{quickActionIcons[icon]}</svg></span>
          <span><b>{label}</b><small>{description}</small></span>
          <span className="admin-home-action-arrow" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M5 12h14M13 6l6 6-6 6"/></svg></span>
        </a>)}
      </div> : <div className="admin-home-empty">No quick actions are available for this account.</div>}
    </section>

    <div className="admin-home-panels admin-home-shortcuts-panel admin-section-gap">
      <section className="admin-card">
        <div className="admin-card-header">
          <div><h2>Pending actions</h2><p>Items that may need your attention.</p></div>
          <span className="admin-home-total">{pendingItems.reduce((total, item) => total + item.count, 0)}</span>
        </div>
        <div className="admin-home-list">
          {pendingItems.length ? pendingItems.map(item => <a className="admin-home-list-row" href={item.href} data-admin-link key={item.href}>
            <span className="admin-home-pending-dot" aria-hidden="true" />
            <b>{item.label}</b>
            <span className="admin-home-count">{item.count}</span>
          </a>) : <p className="admin-home-empty">No pending actions in the areas available to you.</p>}
        </div>
      </section>

      <section className="admin-card">
        <div className="admin-card-header">
          <div><h2>Upcoming events</h2><p>Published events on your calendar.</p></div>
          {canAccessPage(account, "calendar") && <a className="admin-inline-link" href="/calendar" data-admin-link>Open calendar</a>}
        </div>
        <div className="admin-home-list">
          {upcoming.length ? upcoming.map(item => <div className="admin-home-event" key={item.id}>
            <time dateTime={item.startDate}>{new Date(`${item.startDate}T12:00:00`).toLocaleDateString("en-US", { month: "short", day: "numeric" })}</time>
            <span><b>{item.title}</b><small>{item.allDay ? "All day" : `${formatTime12Hour(item.startTime) || "Time TBD"}${item.endTime ? ` Ã¢â‚¬â€œ ${formatTime12Hour(item.endTime)}` : ""}`} Ã‚Â· {item.category || "Event"}</small></span>
            <StatusBadge>{item.status}</StatusBadge>
          </div>) : <p className="admin-home-empty">No upcoming published events.</p>}
        </div>
      </section>
    </div>

  </>;
}

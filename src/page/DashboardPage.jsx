import { useEffect, useState } from "react";
import PageHeader from "../components/common/PageHeader/PageHeader.jsx";
import { formatTime12Hour } from "../utils/timeFormat.js";
import "../components/dashboard/DashboardStats/DashboardStats.css";

const currentMonth = () => { const now = new Date(); return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`; };
const formatMonth = value => {
  const [year, month] = value.split("-").map(Number);
  return new Intl.DateTimeFormat("en", { month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(Date.UTC(year, month - 1, 1)));
};

export default function DashboardPage({ dashboardOverview, loadDashboardMonth }) {
  const [month, setMonth] = useState(() => new URLSearchParams(window.location.search).get("month") || currentMonth());
  const [loading, setLoading] = useState(!dashboardOverview);
  useEffect(() => { if (dashboardOverview?.month === month) setLoading(false); }, [dashboardOverview?.month, month]);
  const data = dashboardOverview?.month === month ? dashboardOverview : null;
  const totals = data?.totals;
  const metrics = [
    ["Total employees", totals?.employees, "Active Staff accounts", "/employees"],
    ["Present days", totals?.present, "Employee-days this month", `/attendance?status=Present`],
    ["Grace time", totals?.grace, "Employee-days this month", `/attendance?status=${encodeURIComponent("Grace Time")}`],
    ["Delayed attendance", totals?.delayed, "Employee-days this month", "/attendance?status=Delayed"],
    ["Absent days", totals?.absent, "Configured work dates after cutoff", "/attendance?status=Absent"],
    ["Approved leave", totals?.onLeave, "Approved employee-days", "/attendance?status=Leave"],
    ["Pending leave", totals?.pendingLeaves, "Awaiting Admin review", "/leave?status=Pending"],
    ["Working days", totals?.companyWorkingDays, "Unique company dates", "/settings"]
  ];
  return <>
    <PageHeader eyebrow="MONTHLY OVERVIEW" title="Dashboard" description="Monthly attendance and workforce statistics from the company working-day calendar." />
    <div className="admin-dashboard-month-toolbar"><label className="admin-field">Month and year<input aria-label="Dashboard month and year" type="month" value={month} disabled={loading} onChange={async event => { const next = event.target.value; if (!next) return; setMonth(next); setLoading(true); try { await loadDashboardMonth?.(next); } catch {} finally { setLoading(false); } }} /></label></div>
    {loading && !data ? <p className="admin-empty-inline" role="status">Loading monthly dashboard…</p> : <>
      {!data?.configured && <p className="admin-report-note" role="status">Monthly working days are not configured for {formatMonth(month)}. Attendance totals that depend on working dates are unavailable.</p>}
      <div className="admin-metric-grid admin-dashboard-metrics">{metrics.map(([label, value, note, href]) => <a className="admin-metric admin-metric-link" href={href} data-admin-link key={label}><span className="admin-metric-label">{label}</span><b className="admin-metric-value">{label === "Working days" && value == null ? "Not Configured" : value ?? 0}</b><small className="admin-metric-note">{note}</small></a>)}</div>
      <div className="admin-dashboard-grid">
        <section className="admin-card"><div className="admin-card-header"><div><h2>Monthly attendance breakdown</h2><p>{formatMonth(month)} · Employee-day totals</p></div><a className="admin-inline-link" href="/attendance-summary" data-admin-link>View summary</a></div><div className="admin-card-body"><div className="admin-attendance-bars">{[["Present", totals?.present || 0, "admin-bar--present"], ["Grace time", totals?.grace || 0, "admin-bar--grace"], ["Delayed", totals?.delayed || 0, "admin-bar--late"], ["Absent", totals?.absent || 0, "admin-bar--late"]].map(([label, value, color]) => { const count = [totals?.present, totals?.grace, totals?.delayed, totals?.absent].reduce((sum, item) => sum + (item || 0), 0); const width = count ? Math.round(value / count * 100) : 0; const widthClass = width === 0 ? "admin-bar-w0" : `admin-bar-w${Math.max(10, Math.round(width / 10) * 10)}`; return <div className="admin-attendance-bar-row" key={label}><span>{label}</span><div className="admin-bar-track"><i className={`${color} ${widthClass}`} /></div><b>{value}</b></div>; })}</div><p className="admin-dashboard-footnote">{data?.configured ? `${totals?.companyWorkingDays} unique configured company working dates; not multiplied by employee count.` : "Configure monthly work dates in Settings to calculate attendance."}</p></div></section>
        <section className="admin-card"><div className="admin-card-header"><div><h2>Upcoming events</h2><p>Published items visible to your account.</p></div><a className="admin-inline-link" href="/calendar" data-admin-link>Open calendar</a></div>{data?.upcomingEvents?.length ? <div className="admin-dashboard-list">{data.upcomingEvents.map(item => <div className="admin-upcoming-row" key={item._id}><span className="admin-upcoming-date">{item.startDate}</span><div><b>{item.title}</b><small>{item.allDay ? "All day" : `${formatTime12Hour(item.startTime) || "Time TBD"}${item.endTime ? ` – ${formatTime12Hour(item.endTime)}` : ""}`} · {item.category || "Event"} · {item.audience || "All staff"}</small></div></div>)}</div> : <p className="admin-empty-inline">No upcoming published events.</p>}</section>
      </div>
    </>}
  </>;
}



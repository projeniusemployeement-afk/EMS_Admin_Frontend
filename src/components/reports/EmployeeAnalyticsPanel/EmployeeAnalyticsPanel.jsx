import { useMemo } from "react";
import EmptyState from "../../common/EmptyState/EmptyState.jsx";
import PageHeader from "../../common/PageHeader/PageHeader.jsx";
import StatusBadge from "../../common/StatusBadge/StatusBadge.jsx";
import AttendanceTrendChart from "../AttendanceTrendChart/AttendanceTrendChart.jsx";
import { attendanceStatus, monthlyPenalty, parseTime, penaltyForRecords } from "../../../utils/attendanceUtils.js";
import { aggregateAttendanceTrend, checkInTrend, summarizeReportRecords } from "../../../utils/reportsAnalytics.js";
import { formatTime12Hour } from "../../../utils/timeFormat.js";
import { formatDate } from "../../../utils/dateUtils.js";
import "./EmployeeAnalyticsPanel.css";

function hourLabel(seconds) {
  const hour = Math.floor(seconds / 3600) % 24;
  const suffix = hour >= 12 ? "PM" : "AM";
  return `${hour % 12 || 12} ${suffix}`;
}

function CheckInTimeChart({ records }) {
  const points = useMemo(() => checkInTrend(records), [records]);
  if (!points.length) return <div className="admin-chart-card"><div className="admin-chart-heading"><div><h3>Check-in time trend</h3><p>Recorded arrival time by day.</p></div></div><EmptyState title="No check-in times" /></div>;
  const minHour = Math.max(0, Math.floor(Math.min(...points.map((point) => point.seconds)) / 3600) - 1);
  const maxHour = Math.min(24, Math.max(minHour + 2, Math.ceil(Math.max(...points.map((point) => point.seconds)) / 3600) + 1));
  const top = 25;
  const bottom = 173;
  const left = 54;
  const group = 78;
  const width = Math.max(660, left + points.length * group + 20);
  const pointY = (seconds) => bottom - ((seconds / 3600 - minHour) / (maxHour - minHour)) * (bottom - top);
  const coords = points.map((point, index) => `${left + index * group + group / 2},${pointY(point.seconds)}`).join(" ");
  const ticks = Array.from({ length: maxHour - minHour + 1 }, (_, index) => minHour + index);

  return <div className="admin-chart-card">
    <div className="admin-chart-heading"><div><h3>Check-in time trend</h3><p>Earlier arrivals appear higher on the chart.</p></div><span className="admin-chart-unit">Local time</span></div>
    <div className="admin-chart-scroll">
      <svg className="admin-analytics-svg admin-checkin-svg" width={width} height="210" viewBox={`0 0 ${width} 210`} role="img" aria-label="Employee check-in time by recorded date">
        <text className="admin-chart-axis-title" x="8" y="16">Time</text>
        {ticks.map((hour) => {
          const y = bottom - (hour - minHour) / (maxHour - minHour) * (bottom - top);
          return <g key={hour}><line className="admin-chart-gridline" x1={left} x2={width - 12} y1={y} y2={y} /><text className="admin-chart-tick" x={left - 9} y={y + 3} textAnchor="end">{hourLabel(hour * 3600)}</text></g>;
        })}
        {points.length > 1 && <polyline className="admin-checkin-line" points={coords} />}
        {points.map((point, index) => {
          const x = left + index * group + group / 2;
          return <g key={point.date}><g><title>{`${point.label}: ${formatTime12Hour(point.checkIn) || point.checkIn} (${attendanceStatus(point.checkIn)})`}</title><circle className="admin-checkin-dot" cx={x} cy={pointY(point.seconds)} r="4" /></g><text className="admin-chart-x-label" x={x} y={bottom + 18} textAnchor="middle">{point.label}</text></g>;
        })}
        <line className="admin-chart-axis" x1={left} x2={width - 12} y1={bottom} y2={bottom} />
        <text className="admin-chart-axis-title" x={width / 2} y="207" textAnchor="middle">Date</text>
      </svg>
    </div>
    <p className="admin-chart-disclaimer">Only dates with a valid recorded check-in are plotted; unrecorded days are not treated as absences.</p>
  </div>;
}

export default function EmployeeAnalyticsPanel({ employee, records, penaltyRecords = records, from, to, workingDayRange }) {
  const summary = summarizeReportRecords(records);
  const penalty = penaltyForRecords(penaltyRecords);
  const monthlySummaries = aggregateAttendanceTrend(records, "Monthly");
  const monthlyPenaltyByKey = new Map(aggregateAttendanceTrend(penaltyRecords, "Monthly").map(month => [month.key, monthlyPenalty(month.delayed)]));
  const configurations = new Map((workingDayRange?.configurations || []).map(item => [item.month, item]));
  const workingDates = new Set((workingDayRange?.configurations || []).flatMap(item => item.configured ? item.workingDates : []).filter(date => date >= from && date <= to && (!employee?.joinedDate || date >= employee.joinedDate)));
  const configuredWorkingDays = workingDayRange?.configured ? workingDates.size : null;
  const presentDates = new Set(records.filter(item => workingDates.has(item.date) && ["Present", "Grace Time", "Delayed"].includes(item.status)).map(item => item.date));
  const attendancePercentage = configuredWorkingDays ? Math.round(presentDates.size / configuredWorkingDays * 100) : null;
  const recordedAbsences = new Set(records.filter(item => item.status === "Absent").map(item => item.date)).size;
  const recordedLeaveDays = new Set(records.filter(item => workingDates.has(item.date) && item.status === "Leave").map(item => item.date)).size;
  if (!employee) return <div className="admin-card"><EmptyState title="Choose an employee" description="Search and select an employee to see their attendance history." /></div>;

  return <section className="admin-employee-analytics">
    <div className="admin-employee-summary-head"><div className="admin-employee-summary-avatar">{employee.name.split(" ").map((part) => part[0]).slice(0, 2).join("")}</div><div><span className="admin-eyebrow">INDIVIDUAL ANALYTICS</span><h2>{employee.name}</h2><p>{employee.id} Â· {employee.department} Â· {employee.designation} Â· Date of Joining: {employee.joinedDate || "Not Provided"}</p></div><StatusBadge>{employee.status}</StatusBadge></div>
    <div className="admin-employee-period-note">{formatDate(from)} â€“ {formatDate(to)} Â· {summary.total} recorded check-in{summary.total === 1 ? "" : "s"}</div>
    <div className="admin-metric-grid admin-employee-metrics">
      <div className="admin-metric"><span className="admin-metric-label">On-time rate Â· selected range</span><b className="admin-metric-value">{summary.onTimeRate === null ? "â€”" : `${summary.onTimeRate}%`}</b><small className="admin-metric-note">Present + Grace / recorded check-ins</small></div>
      <div className="admin-metric"><span className="admin-metric-label">Present</span><b className="admin-metric-value">{summary.present}</b><small className="admin-metric-note">Before 10:30 AM</small></div>
      <div className="admin-metric"><span className="admin-metric-label">Grace time</span><b className="admin-metric-value">{summary.grace}</b><small className="admin-metric-note">10:30â€“10:35 AM inclusive</small></div>
      <div className="admin-metric"><span className="admin-metric-label">Delayed arrivals</span><b className="admin-metric-value">{summary.delayed}</b><small className="admin-metric-note">After 10:35 AM</small></div>
      <div className="admin-metric"><span className="admin-metric-label">Working days</span><b className="admin-metric-value">{configuredWorkingDays ?? "Not Configured"}</b><small className="admin-metric-note">Unique configured dates for this employeeâ€™s range</small></div>
      <div className="admin-metric"><span className="admin-metric-label">Attendance percentage</span><b className="admin-metric-value">{attendancePercentage == null ? "Not Configured" : `${attendancePercentage}%`}</b><small className="admin-metric-note">Present check-ins / configured working days</small></div>
      <div className="admin-metric"><span className="admin-metric-label">Approved leave</span><b className="admin-metric-value">{workingDayRange?.configured ? recordedLeaveDays : "Not Configured"}</b><small className="admin-metric-note">Stored approved leave attendance dates</small></div>
      <div className="admin-metric"><span className="admin-metric-label">Recorded absences</span><b className="admin-metric-value">{recordedAbsences}</b><small className="admin-metric-note">Stored Absent records</small></div>
      <div className="admin-metric"><span className="admin-metric-label">Incomplete checkouts</span><b className="admin-metric-value">{summary.incompleteCheckouts}</b><small className="admin-metric-note">Recorded check-ins without checkout</small></div>
      <div className="admin-metric"><span className="admin-metric-label">Late-arrival penalty</span><b className="admin-metric-value">{penalty.toFixed(1)}</b><small className="admin-metric-note">Monthly rule applied per month in this range</small></div>
    </div>
    <section className="admin-card"><div className="admin-card-header"><div><h3>Monthly attendance summary</h3><p>Attendance dates follow the saved company calendar. Penalties use the complete calendar month.</p></div></div><div className="admin-table-wrap"><table className="admin-table"><thead><tr><th>Month</th><th>Working days</th><th>On-time rate</th><th>Present</th><th>Grace</th><th>Delayed in range</th><th>Absences</th><th>Full-month penalty</th></tr></thead><tbody>{monthlySummaries.map((month) => { const config = configurations.get(month.key); const monthAbsences = new Set(records.filter(item => item.date.startsWith(month.key) && item.status === "Absent").map(item => item.date)).size; return <tr key={month.key}><td>{month.label}</td><td>{config?.configured ? config.workingDates.filter(date => date >= from && date <= to && (!employee.joinedDate || date >= employee.joinedDate)).length : "Not Configured"}</td><td>{month.onTimeRate}%</td><td>{month.present}</td><td>{month.grace}</td><td>{month.delayed}</td><td>{monthAbsences}</td><td>{(monthlyPenaltyByKey.get(month.key) || 0).toFixed(1)}</td></tr>; })}{!monthlySummaries.length && <tr><td colSpan="8" className="admin-report-empty">No monthly records in the selected range.</td></tr>}</tbody></table></div></section>
    <div className="admin-employee-charts"><AttendanceTrendChart records={records} granularity="Daily" title="Daily attendance history" /><CheckInTimeChart records={records} /></div>
  </section>;
}


import { useEffect, useMemo, useState } from "react";
import PageHeader from "../components/common/PageHeader/PageHeader.jsx";
import { adminApi } from "../services/api.js";
import { createReportPdf, downloadBlob } from "../utils/pdfExport.js";
import { toMonthKey } from "../utils/dateUtils.js";
import "./AttendanceSummaryPage.css";

const escapeCsv = value => `"${String(value ?? "").replaceAll('"', '""')}"`;
const showConfigured = value => value == null ? "Not Configured" : value;

export default function AttendanceSummaryPage({ employees = [] }) {
  const [month, setMonth] = useState(toMonthKey());
  const [employeeId, setEmployeeId] = useState("");
  const [department, setDepartment] = useState("");
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const departments = useMemo(() => [...new Set(employees.map(item => item.department).filter(Boolean))].sort(), [employees]);

  useEffect(() => {
    let active = true;
    setLoading(true);
    const params = new URLSearchParams({ month });
    if (employeeId) params.set("employeeId", employeeId);
    if (department) params.set("department", department);
    adminApi.request(`/attendance/monthly?${params}`).then(value => { if (active) { setData(value); setError(""); } }).catch(reason => { if (active) setError(reason.message || "Monthly attendance could not be loaded."); }).finally(() => active && setLoading(false));
    return () => { active = false; };
  }, [month, employeeId, department]);

  const rows = data?.records || [];
  const summaries = data?.summaries || [];
  const summary = employeeId ? data?.summary : null;
  const cards = summary ? [
    ["Total working days", showConfigured(data?.companyWorkingDays)], ["Present days", summary.presentDays], ["Approved leave days", showConfigured(summary.approvedLeaveDays)],
    ["Unauthorized absent days", summary.absentDays], ["Delayed entries", summary.delayedEntries], ["Late-entry deduction", `${summary.lateEntryDeduction} day(s)`]
  ] : [["Employees", summaries.length], ["Working days", showConfigured(data?.companyWorkingDays)], ["Present days", summaries.reduce((n, item) => n + item.presentDays, 0)], ["Approved leave", data?.configured ? summaries.reduce((n, item) => n + item.approvedLeaveDays, 0) : "Not Configured"], ["Absences", summaries.reduce((n, item) => n + item.absentDays, 0)], ["Late deductions", `${summaries.reduce((n, item) => n + item.lateEntryDeduction, 0)} day(s)`]];
  const exportRows = rows.map(row => [row.date, row.day, row.employeeName, row.employeeId, row.department, row.checkIn, row.checkOut, row.status, row.delay ? "Yes" : "No"]);
  function exportCsv() {
    const content = [["Month", month], ["Company working days", showConfigured(data?.companyWorkingDays)], [], ["Date", "Day", "Employee", "Employee ID", "Department", "Check-in", "Check-out", "Status", "Delayed"], ...exportRows].map(row => row.map(escapeCsv).join(",")).join("\r\n");
    downloadBlob(new Blob(["\uFEFF", content], { type: "text/csv;charset=utf-8" }), `attendance-summary-${month}.csv`);
  }
  async function exportPdf() {
    const bytes = await createReportPdf({ title: "Monthly Attendance Summary", subtitle: `${month} | ${summary?.employeeName || (department || "All employees")} | Working days: ${showConfigured(data?.companyWorkingDays)}`, columns: ["Date", "Day", "Employee", "Check-in", "Check-out", "Status", "Delay"], rows: rows.map(row => [row.date, row.day, row.employeeName, row.checkIn || "N/A", row.checkOut || "N/A", row.status, row.delay ? "Yes" : "No"]) });
    downloadBlob(new Blob([bytes], { type: "application/pdf" }), `attendance-summary-${month}.pdf`);
  }

  return <>
    <PageHeader title="Attendance Summary" description="Monthly attendance, approved leave, absences and delay deductions from company records." actions={<div className="admin-att-summary-actions"><button className="admin-button admin-button--secondary" type="button" onClick={exportCsv} disabled={!rows.length}>Download CSV</button><button className="admin-button admin-button--primary" type="button" onClick={exportPdf} disabled={!rows.length}>Download PDF</button></div>} />
    <section className="admin-card admin-att-summary-filters"><label className="admin-field">Employee<select value={employeeId} onChange={event => setEmployeeId(event.target.value)}><option value="">All employees</option>{employees.map(item => <option key={item.id} value={item.employeeId || item.id}>{item.name} · {item.employeeId || item.id}</option>)}</select></label><label className="admin-field">Department<select value={department} onChange={event => setDepartment(event.target.value)}><option value="">All departments</option>{departments.map(item => <option key={item} value={item}>{item}</option>)}</select></label><label className="admin-field">Month<input type="month" value={month} onChange={event => setMonth(event.target.value)} /></label><label className="admin-field">Year<input type="number" min="2000" max="2100" value={month.slice(0, 4)} onChange={event => setMonth(`${event.target.value}-${month.slice(5, 7)}`)} /></label></section>
    {error && <div className="admin-alert" role="alert">{error}</div>}
    {loading ? <p className="admin-empty-inline" role="status">Loading monthly attendance…</p> : <>
      <section className="admin-metric-grid admin-att-summary-metrics">{cards.map(([label, value]) => <article className="admin-metric" key={label}><span className="admin-metric-label">{label}</span><b className="admin-metric-value">{value ?? 0}</b><small className="admin-metric-note">{month}</small></article>)}</section>
      {summary && <p className="admin-att-summary-rate">Attendance percentage <strong>{summary.attendancePercentage == null ? "Not Configured" : `${summary.attendancePercentage}%`}</strong></p>}
      {!data?.configured && <p className="admin-att-summary-unconfigured" role="status">Working days are not configured for {month}. Configure the exact dates in Settings; attendance percentages and working-day-based leave totals are unavailable.</p>}
      <section className="admin-card"><div className="admin-card-header"><div><h2>Employee monthly totals</h2><p>{summaries.length} employees · deductions calculated per employee and month</p></div></div><div className="admin-table-wrap"><table className="admin-table"><thead><tr><th>Employee</th><th>Department</th><th>Working days</th><th>Present</th><th>Leave</th><th>Absent</th><th>Delayed</th><th>Deduction</th><th>Attendance</th></tr></thead><tbody>{summaries.map(item => <tr key={item.employeeId}><td>{item.employeeName} · {item.employeeId}</td><td>{item.department || "—"}</td><td>{showConfigured(item.totalWorkingDays)}</td><td>{item.presentDays}</td><td>{showConfigured(item.approvedLeaveDays)}</td><td>{item.absentDays}</td><td>{item.delayedEntries}</td><td>{item.lateEntryDeduction}</td><td>{item.attendancePercentage == null ? "Not Configured" : `${item.attendancePercentage}%`}</td></tr>)}{!summaries.length && <tr><td colSpan="9">No employee totals for the selected filters.</td></tr>}</tbody></table></div></section>
    </>}
  </>;
}

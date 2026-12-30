import { useEffect, useMemo, useState } from "react";
import PageHeader from "../components/common/PageHeader/PageHeader.jsx";
import ReportsLayout from "../components/reports/ReportsLayout/ReportsLayout.jsx";
import AttendanceTrendChart from "../components/reports/AttendanceTrendChart/AttendanceTrendChart.jsx";
import DepartmentComparisonChart from "../components/reports/DepartmentComparisonChart/DepartmentComparisonChart.jsx";
import { attendanceStatus, penaltyForRecords } from "../utils/attendanceUtils.js";
import { aggregateAttendanceTrend, compareDepartments, filterReportEmployees, filterReportRecords, REPORT_GRANULARITIES, summarizeReportRecords } from "../utils/reportsAnalytics.js";
import { formatDate, toDateKey } from "../utils/dateUtils.js";
import { formatTime12Hour } from "../utils/timeFormat.js";
import { downloadReportPdf } from "../utils/reportExportBrowser.js";
import { createCsvBlob } from "../utils/csvExport.js";
import { downloadBlob } from "../utils/pdfExport.js";
import { adminApi } from "../services/api.js";
import "./ReportsPage.css";

function MissingCheckoutPagination({ page, pages, onPageChange }) {
  const count = Math.max(1, Number(pages) || 1), current = Math.min(count, Math.max(1, Number(page) || 1));
  const nums = count <= 6 ? Array.from({ length: count }, (_, i) => i + 1) : current <= 4 ? [1, 2, 3, 4, "end", count] : current >= count - 3 ? [1, "start", count - 3, count - 2, count - 1, count] : [1, "start", current - 1, current, current + 1, "end", count];
  return <nav className="admin-missing-checkout-pagination" aria-label="Missing check-outs pagination"><span>Page {current} of {count}</span><div><button className="admin-button admin-button--secondary" type="button" disabled={current <= 1} onClick={() => onPageChange(current - 1)}>Previous</button>{nums.map((n, i) => typeof n === "string" ? <span className="admin-pagination-ellipsis" key={n}>{String.fromCharCode(0x2026)}</span> : <button key={`${n}-${i}`} className={`admin-button ${n === current ? "admin-button--primary" : "admin-button--secondary"}`} type="button" aria-current={n === current ? "page" : undefined} onClick={() => onPageChange(n)}>{n}</button>)}<button className="admin-button admin-button--secondary" type="button" disabled={current >= count} onClick={() => onPageChange(current + 1)}>Next</button></div></nav>;
}

const MISSING_CHECKOUT_PAGE_SIZE = 10;

function locationLabel(value) {
  if (!value || typeof value !== "object") return value || "";
  if (Number.isFinite(value.latitude) && Number.isFinite(value.longitude)) return `${value.latitude}, ${value.longitude}`;
  return Object.entries(value).map(([key, item]) => `${key}: ${item}`).join("; ");
}

function attendanceLocation(record) {
  const address = record.locationAddress || (typeof record.location === "string" ? record.location : "");
  const coordinates = record.locationCoordinates;
  if (address && coordinates && address !== coordinates) return `${address}; GPS: ${coordinates}`;
  if (address || coordinates) return address || `GPS: ${coordinates}`;
  return locationLabel(record.location);
}

export default function ReportsPage({ attendance, employees, notify }) {
  const today = toDateKey();
  const [from, setFrom] = useState(`${today.slice(0, 7)}-01`);
  const [to, setTo] = useState(today);
  const [department, setDepartment] = useState("");
  const [employeeSearch, setEmployeeSearch] = useState("");
  const [granularity, setGranularity] = useState("Daily");
  const [comparisonMetric, setComparisonMetric] = useState("Present Percentage");
  const [missingCheckoutPage, setMissingCheckoutPage] = useState(1);
  const [workingDayRange, setWorkingDayRange] = useState(null);
  const [workingDayError, setWorkingDayError] = useState("");

  const availableEmployees = useMemo(() => employees.filter(employee => employee.status !== "Inactive"), [employees]);
  const departments = useMemo(() => [...new Set(availableEmployees.map((employee) => employee.department).filter(Boolean))].sort(), [availableEmployees]);
  const filteredEmployees = useMemo(() => filterReportEmployees(availableEmployees, { department, search: employeeSearch }).sort((a, b) => String(a.name).localeCompare(String(b.name))), [availableEmployees, department, employeeSearch]);
  const selectedEmployeeCount = filteredEmployees.length;
  const reportRecords = useMemo(() => filterReportRecords(attendance, filteredEmployees, { from, to, department }), [attendance, filteredEmployees, from, to, department]);
  const monthWindowStart = `${from.slice(0, 7)}-01`;
  const nextMonth = new Date(`${to.slice(0, 7)}-01T00:00:00Z`);
  nextMonth.setUTCMonth(nextMonth.getUTCMonth() + 1);
  const monthWindowEnd = new Date(nextMonth.valueOf() - 86400000).toISOString().slice(0, 10);
  useEffect(() => {
    let active = true;
    setWorkingDayRange(null);
    setWorkingDayError("");
    adminApi.request(`/attendance/working-days?from=${monthWindowStart.slice(0, 7)}&to=${monthWindowEnd.slice(0, 7)}`).then(value => { if (active) setWorkingDayRange(value); }).catch(error => { if (active) setWorkingDayError(error.message || "Monthly working days could not be loaded."); });
    return () => { active = false; };
  }, [monthWindowStart, monthWindowEnd]);
  const penaltyRecords = useMemo(() => filterReportRecords(attendance, filteredEmployees, { from: monthWindowStart, to: monthWindowEnd, department }), [attendance, filteredEmployees, monthWindowStart, monthWindowEnd, department]);
  const summary = summarizeReportRecords(reportRecords);
  const trend = aggregateAttendanceTrend(reportRecords, granularity);
  const departmentData = compareDepartments(reportRecords);
  const missingCheckoutRows = reportRecords.filter(item => item.incompleteCheckout ?? Boolean(item.checkIn && !item.checkOut));
  const missingCheckoutPageCount = Math.max(1, Math.ceil(missingCheckoutRows.length / MISSING_CHECKOUT_PAGE_SIZE));
  const visibleMissingCheckoutRows = missingCheckoutRows.slice((missingCheckoutPage - 1) * MISSING_CHECKOUT_PAGE_SIZE, missingCheckoutPage * MISSING_CHECKOUT_PAGE_SIZE);
  const monthlyPenaltyTotal = penaltyForRecords(penaltyRecords);
  const selectedPeriod = formatDate(from) + " – " + formatDate(to);
  const configuredWorkingDates = workingDayRange?.configurations.flatMap(item => item.workingDates).filter(date => date >= from && date <= to) || [];
  const workingDaysValue = workingDayRange?.configured ? new Set(configuredWorkingDates).size : null;
  const workingDaysLabel = workingDayRange ? workingDaysValue ?? "Not Configured" : workingDayError ? "Unavailable" : "Loading…";

  useEffect(() => { setMissingCheckoutPage(1); }, [from, to, department, employeeSearch]);

  function changeFrom(value) {
    setFrom(value);
    if (value && to && value > to) setTo(value);
  }

  function changeTo(value) {
    setTo(value);
    if (value && from && value < from) setFrom(value);
  }

  function exportCsv() {
    const rows = reportRecords.map(item => [item.date, item.employeeId, item.employee?.name ?? "", item.employee?.department ?? "", item.checkIn || "", item.checkOut || "", item.status || attendanceStatus(item.checkIn), attendanceLocation(item)]);
    const blob = createCsvBlob({ headers: ["Date", "Employee ID", "Employee", "Department", "Check-in", "Check-out", "Status", "Location"], rows, metadata: [["Period", `${from} to ${to}`], ["Department filter", department || "All departments"], ["Employee search", employeeSearch || "All employees"], ["Company working days", workingDaysLabel]] });
    downloadBlob(blob, `attendance-report-${from}-to-${to}.csv`); notify?.("success", "Attendance report exported.");
  }

  async function exportPdf() {
    const columns = [
      { header: "Date", weight: 0.9 }, { header: "Employee ID", weight: 1.1 }, { header: "Employee", weight: 1.45 },
      { header: "Department", weight: 1.3 }, { header: "Check-in", weight: 0.8 }, { header: "Check-out", weight: 0.8 },
      { header: "Status", weight: 0.95 }, { header: "Location", weight: 1.8, fontSize: 7.2 }
    ];
    const rows = reportRecords.map(item => [item.date, item.employeeId, item.employee?.name ?? "", item.employee?.department ?? "", item.checkIn, item.checkOut || "Not recorded", item.status || attendanceStatus(item.checkIn), attendanceLocation(item)]);
    const charts = [
      { title: `Attendance trend (${granularity.toLowerCase()})`, maxValue: Math.max(1, ...trend.map(item => item.total)), groups: trend.map(item => ({ label: item.label, values: [{ label: "Present", value: item.present, color: "#315fc9" }, { label: "Grace", value: item.grace, color: "#55a57b" }, { label: "Delayed", value: item.delayed, color: "#d49b37" }, { label: "Absent", value: item.absent, color: "#ce5963" }, { label: "Half-day", value: item.halfDays * 0.5, color: "#8b72c4" }] })), series: [{ label: "Present", color: "#315fc9" }, { label: "Grace", color: "#55a57b" }, { label: "Delayed", color: "#d49b37" }, { label: "Absent", color: "#ce5963" }, { label: "Half-day", color: "#8b72c4" }] },
      { title: `Department comparison (${comparisonMetric.toLowerCase()})`, maxValue: comparisonMetric === "Average Working Hours" ? Math.max(1, ...departmentData.map(item => item.averageWorkingHours || 0)) : 100, groups: departmentData.map(item => ({ label: item.department, values: [{ label: comparisonMetric, value: item[{ "Present Percentage": "presentPercentage", "Delayed Percentage": "delayedPercentage", "Absent Percentage": "absentPercentage", "Average Working Hours": "averageWorkingHours" }[comparisonMetric]], color: "#315fc9" }] })), series: [{ label: comparisonMetric, color: "#315fc9" }] }
    ];
    const summaryMetrics = [["Attendance records", summary.total], ["Attended", summary.attended], ["Delayed", summary.delayed], ["On-time rate", summary.onTimeRate == null ? "N/A" : `${summary.onTimeRate}%`], ["Absent", summary.absent], ["Approved leave", summary.approvedLeave], ["Permission days", summary.permissionDays], ["Half-days", summary.halfDays], ["Incomplete checkouts", summary.incompleteCheckouts], ["Working days", workingDaysLabel]];
    try { await downloadReportPdf({ title: "Attendance Report", subtitle: `Period ${from} to ${to} | Department: ${department || "All departments"} | Employee search: ${employeeSearch || "All employees"}`, columns, rows, summary: summaryMetrics, charts }, `attendance-report-${from}-to-${to}.pdf`); notify?.("success", "Attendance report PDF downloaded."); }
    catch (error) { notify?.("error", error.message || "Attendance report PDF could not be downloaded."); }
  }
  return <ReportsLayout>
    <PageHeader title="Attendance analytics" description="Explore recorded attendance patterns by date, department, and employee." actions={<div className="admin-reports-page-export-actions"><button className="admin-button admin-button--secondary" type="button" onClick={exportCsv}><svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M12 3v12m-5-5 5 5 5-5M4 17v4h16v-4"/><path d="M3 7h4M3 11h3M3 15h4"/></svg>Export CSV</button><button className="admin-button admin-button--primary" type="button" onClick={exportPdf}><svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M6 3h9l4 4v14H6z"/><path d="M14 3v5h5M9 13h7M9 16h5"/></svg>Download PDF</button></div>} />
    <div className="admin-card admin-report-controls"><div className="admin-card-body"><div className="admin-report-filters">
      <label className="admin-field">From<input type="date" value={from} max={to} onChange={(event) => changeFrom(event.target.value)} /></label>
      <label className="admin-field">To<input type="date" value={to} min={from} onChange={(event) => changeTo(event.target.value)} /></label>
      <label className="admin-field">Department<select className="admin-filter-select" value={department} onChange={(event) => setDepartment(event.target.value)}><option value="">All departments</option>{departments.map((item) => <option key={item}>{item}</option>)}</select></label>
      <label className="admin-field">Search employees<input type="search" value={employeeSearch} onChange={event => setEmployeeSearch(event.target.value)} placeholder="Name, employee ID, or department" /></label>
      <label className="admin-field">Trend interval<select className="admin-filter-select" value={granularity} onChange={(event) => setGranularity(event.target.value)}>{REPORT_GRANULARITIES.map((item) => <option key={item}>{item}</option>)}</select></label>
      <span className="admin-report-period">{selectedPeriod}</span>
    </div></div></div>
    {!filteredEmployees.length && <div className="admin-report-empty" role="status">No employees match this search and department filter. Clear the search or adjust the department to restore report results.</div>}

    <div className="admin-metric-grid admin-report-summary">
      <div className="admin-metric"><span className="admin-metric-label">Attendance records</span><b className="admin-metric-value">{summary.total}</b><small className="admin-metric-note">Selected period</small></div>
      <div className="admin-metric"><span className="admin-metric-label">Attended</span><b className="admin-metric-value">{summary.attended}</b><small className="admin-metric-note">Present + Grace + Delayed + half-day</small></div>
      <div className="admin-metric"><span className="admin-metric-label">Grace time</span><b className="admin-metric-value">{summary.grace}</b><small className="admin-metric-note">10:30–10:35 AM inclusive</small></div>
      <div className="admin-metric"><span className="admin-metric-label">Delayed arrivals</span><b className="admin-metric-value">{summary.delayed}</b><small className="admin-metric-note">{summary.eligibleAttendanceDays ? `${Math.round(summary.delayed / summary.eligibleAttendanceDays * 100)}% of eligible attendance days` : "No eligible attendance days"}</small></div>
      <div className="admin-metric"><span className="admin-metric-label">On-time rate</span><b className="admin-metric-value">{summary.onTimeRate === null ? "?" : `${summary.onTimeRate}%`}</b><small className="admin-metric-note">Present + Grace / attended entries</small></div>
      <div className="admin-metric"><span className="admin-metric-label">Incomplete checkouts</span><b className="admin-metric-value">{summary.incompleteCheckouts}</b><small className="admin-metric-note">Recorded check-in without checkout</small></div>
      <div className="admin-metric"><span className="admin-metric-label">Working days</span><b className="admin-metric-value">{workingDaysLabel}</b><small className="admin-metric-note">Unique company dates in the selected period</small></div>
      <div className="admin-metric"><span className="admin-metric-label">Recorded absences</span><b className="admin-metric-value">{summary.absent}</b><small className="admin-metric-note">Stored Absent attendance records</small></div>
      <div className="admin-metric"><span className="admin-metric-label">Approved leave</span><b className="admin-metric-value">{summary.approvedLeave}</b><small className="admin-metric-note">Approved leave attendance records</small></div>
      <div className="admin-metric"><span className="admin-metric-label">Permission days</span><b className="admin-metric-value">{summary.permissionDays}</b><small className="admin-metric-note">Permission attendance records</small></div>
      <div className="admin-metric"><span className="admin-metric-label">Half-days</span><b className="admin-metric-value">{summary.halfDays}</b><small className="admin-metric-note">Half-day attendance records</small></div>
      <div className="admin-metric"><span className="admin-metric-label">Total employees</span><b className="admin-metric-value">{selectedEmployeeCount}</b><small className="admin-metric-note">Matching department and employee filters</small></div>
      <div className="admin-metric"><span className="admin-metric-label">Monthly penalty</span><b className="admin-metric-value">{monthlyPenaltyTotal.toFixed(1)}</b><small className="admin-metric-note">Monthly rule applied per employee</small></div>
    </div>
    <div className="admin-report-note">{workingDayError || (!workingDayRange ? "Loading monthly working-day configurations?" : !workingDayRange.configured ? "Working days are not configured for every month in this period. Configure each month in Settings; no working-day total is assumed." : "Working days count unique configured dates. Arrival rates use recorded attendance entries.")}</div>

    <section className="admin-report-section-title"><div><h2>Attendance trend</h2><p>Counts use the same date and department filters shown above.</p></div></section>
    <AttendanceTrendChart records={reportRecords} granularity={granularity} />

    <section className="admin-report-section-title"><div><h2>Department comparison</h2><p>Compare present, delayed, absent, and average working-hour metrics. Hover bars for values.</p></div></section>
    <DepartmentComparisonChart records={reportRecords} metric={comparisonMetric} onMetricChange={setComparisonMetric} />

    <section className="admin-report-section-title"><div><h2>Missing check-outs</h2><p>Employees with a recorded check-in and no check-out for the selected filters.</p></div></section>
    <div className="admin-card admin-report-detail"><div className="admin-card-body">
      {visibleMissingCheckoutRows.length ? <><div className="admin-report-table-wrap"><table className="admin-report-table"><thead><tr><th>Date</th><th>Employee</th><th>Employee ID</th><th>Department</th><th>Check-in</th><th>Status</th></tr></thead><tbody>{visibleMissingCheckoutRows.map((item, index) => <tr key={item.id || `${item.date}-${item.employeeId}-${index}`}><td>{formatDate(item.date)}</td><td>{item.employee?.name || "Employee profile unavailable"}</td><td>{item.employeeId}</td><td>{item.employee?.department || "Unassigned"}</td><td>{formatTime12Hour(item.checkIn) || "?"}</td><td>{item.status || attendanceStatus(item.checkIn)}</td></tr>)}</tbody></table></div>
      <MissingCheckoutPagination page={missingCheckoutPage} pages={missingCheckoutPageCount} onPageChange={setMissingCheckoutPage} /></> : <p className="admin-report-empty">No missing check-outs match these filters.</p>}
    </div></div>

  </ReportsLayout>;
}




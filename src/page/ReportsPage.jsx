import { useEffect, useMemo, useState } from "react";
import PageHeader from "../components/common/PageHeader/PageHeader.jsx";
import ReportsLayout from "../components/reports/ReportsLayout/ReportsLayout.jsx";
import AttendanceTrendChart from "../components/reports/AttendanceTrendChart/AttendanceTrendChart.jsx";
import DepartmentComparisonChart from "../components/reports/DepartmentComparisonChart/DepartmentComparisonChart.jsx";
import { attendanceStatus, penaltyForRecords } from "../utils/attendanceUtils.js";
import { aggregateAttendanceTrend, compareDepartments, filterReportRecords, REPORT_GRANULARITIES, summarizeReportRecords } from "../utils/reportsAnalytics.js";
import { formatDate, toDateKey } from "../utils/dateUtils.js";
import { downloadReportPdf } from "../utils/reportExportBrowser.js";
import { createCsvBlob } from "../utils/csvExport.js";
import { downloadBlob } from "../utils/pdfExport.js";
import { adminApi } from "../services/api.js";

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

export default function ReportsPage({ attendance, employees }) {
  const today = toDateKey();
  const [from, setFrom] = useState(`${today.slice(0, 7)}-01`);
  const [to, setTo] = useState(today);
  const [department, setDepartment] = useState("");
  const [granularity, setGranularity] = useState("Daily");
  const [workingDayRange, setWorkingDayRange] = useState(null);
  const [workingDayError, setWorkingDayError] = useState("");

  const departments = useMemo(() => [...new Set(employees.map((employee) => employee.department).filter(Boolean))].sort(), [employees]);
  const reportRecords = useMemo(() => filterReportRecords(attendance, employees, { from, to, department }), [attendance, employees, from, to, department]);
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
  const penaltyRecords = useMemo(() => filterReportRecords(attendance, employees, { from: monthWindowStart, to: monthWindowEnd, department }), [attendance, employees, monthWindowStart, monthWindowEnd, department]);
  const summary = summarizeReportRecords(reportRecords);
  const monthlyPenaltyTotal = penaltyForRecords(penaltyRecords);
  const selectedPeriod = formatDate(from) + " – " + formatDate(to);
  const configuredWorkingDates = workingDayRange?.configurations.flatMap(item => item.workingDates).filter(date => date >= from && date <= to) || [];
  const workingDaysValue = workingDayRange?.configured ? new Set(configuredWorkingDates).size : null;
  const workingDaysLabel = workingDayRange ? workingDaysValue ?? "Not Configured" : workingDayError ? "Unavailable" : "Loading…";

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
    const blob = createCsvBlob({ headers: ["Date", "Employee ID", "Employee", "Department", "Check-in", "Check-out", "Status", "Location"], rows, metadata: [["Period", `${from} to ${to}`], ["Department filter", department || "All departments"], ["Company working days", workingDaysLabel]] });
    downloadBlob(blob, `attendance-report-${from}-to-${to}.csv`);
  }

  async function exportPdf() {
    const columns = [
      { header: "Date", weight: 0.9 }, { header: "Employee ID", weight: 1.1 }, { header: "Employee", weight: 1.45 },
      { header: "Department", weight: 1.3 }, { header: "Check-in", weight: 0.8 }, { header: "Check-out", weight: 0.8 },
      { header: "Status", weight: 0.95 }, { header: "Location", weight: 1.8, fontSize: 7.2 }
    ];
    const rows = reportRecords.map(item => [item.date, item.employeeId, item.employee?.name ?? "", item.employee?.department ?? "", item.checkIn, item.checkOut || "Not recorded", item.status || attendanceStatus(item.checkIn), attendanceLocation(item)]);
    const trend = aggregateAttendanceTrend(reportRecords, granularity);
    const departmentData = compareDepartments(reportRecords);
    const charts = [
      { title: `Attendance trend (${granularity.toLowerCase()})`, maxValue: Math.max(1, ...trend.map(item => item.total)), groups: trend.map(item => ({ label: item.label, values: [{ label: "Present", value: item.present, color: "#315fc9" }, { label: "Grace", value: item.grace, color: "#55a57b" }, { label: "Delayed", value: item.delayed, color: "#d49b37" }] })), series: [{ label: "Present", color: "#315fc9" }, { label: "Grace", color: "#55a57b" }, { label: "Delayed", color: "#d49b37" }] },
      { title: "Department comparison (%)", maxValue: 100, groups: departmentData.map(item => ({ label: item.department, values: [{ label: "On-time", value: item.attendanceRate, color: "#315fc9" }, { label: "Delayed", value: item.delayedRate, color: "#d49b37" }] })), series: [{ label: "On-time", color: "#315fc9" }, { label: "Delayed", color: "#d49b37" }] }
    ];
    const summaryMetrics = [["Recorded check-ins", summary.total], ["Present", summary.present], ["Grace time", summary.grace], ["Delayed", summary.delayed], ["On-time rate", summary.onTimeRate == null ? "N/A" : `${summary.onTimeRate}%`], ["Recorded absences", reportRecords.filter(item => item.status === "Absent").length], ["Incomplete checkouts", summary.incompleteCheckouts], ["Working days", workingDaysLabel]];
    await downloadReportPdf({ title: "Attendance Report", subtitle: `Period ${from} to ${to} | Department: ${department || "All departments"}`, columns, rows, summary: summaryMetrics, charts }, `attendance-report-${from}-to-${to}.pdf`);
  }
  return <ReportsLayout>
    <PageHeader title="Attendance analytics" description="Explore recorded attendance patterns by date, department, and employee." actions={<div className="admin-report-downloads"><button className="admin-button admin-button--secondary" type="button" onClick={exportCsv}>Download CSV</button><button className="admin-button admin-button--primary" type="button" onClick={exportPdf}>Download PDF</button></div>} />
    <div className="admin-card admin-report-controls"><div className="admin-card-body"><div className="admin-report-filters">
      <label className="admin-field">From<input type="date" value={from} max={to} onChange={(event) => changeFrom(event.target.value)} /></label>
      <label className="admin-field">To<input type="date" value={to} min={from} onChange={(event) => changeTo(event.target.value)} /></label>
      <label className="admin-field">Department<select className="admin-filter-select" value={department} onChange={(event) => setDepartment(event.target.value)}><option value="">All departments</option>{departments.map((item) => <option key={item}>{item}</option>)}</select></label>
      <label className="admin-field">Trend interval<select className="admin-filter-select" value={granularity} onChange={(event) => setGranularity(event.target.value)}>{REPORT_GRANULARITIES.map((item) => <option key={item}>{item}</option>)}</select></label>
      <span className="admin-report-period">{selectedPeriod}</span>
    </div></div></div>

    <div className="admin-metric-grid admin-report-summary">
      <div className="admin-metric"><span className="admin-metric-label">Recorded check-ins</span><b className="admin-metric-value">{summary.total}</b><small className="admin-metric-note">Selected period</small></div>
      <div className="admin-metric"><span className="admin-metric-label">Present</span><b className="admin-metric-value">{summary.present}</b><small className="admin-metric-note">Before 10:30 AM</small></div>
      <div className="admin-metric"><span className="admin-metric-label">Grace time</span><b className="admin-metric-value">{summary.grace}</b><small className="admin-metric-note">10:30–10:35 AM inclusive</small></div>
      <div className="admin-metric"><span className="admin-metric-label">Delayed arrivals</span><b className="admin-metric-value">{summary.delayed}</b><small className="admin-metric-note">{summary.total ? `${Math.round(summary.delayed / summary.total * 100)}% of recorded check-ins` : "No records in this period"}</small></div>
      <div className="admin-metric"><span className="admin-metric-label">On-time rate</span><b className="admin-metric-value">{summary.onTimeRate === null ? "—" : `${summary.onTimeRate}%`}</b><small className="admin-metric-note">Present + Grace / recorded check-ins</small></div>
      <div className="admin-metric"><span className="admin-metric-label">Incomplete checkouts</span><b className="admin-metric-value">{summary.incompleteCheckouts}</b><small className="admin-metric-note">Recorded check-in without checkout</small></div>
      <div className="admin-metric"><span className="admin-metric-label">Working days</span><b className="admin-metric-value">{workingDaysLabel}</b><small className="admin-metric-note">Unique company dates in the selected period</small></div>
      <div className="admin-metric"><span className="admin-metric-label">Recorded absences</span><b className="admin-metric-value">{reportRecords.filter(item => item.status === "Absent").length}</b><small className="admin-metric-note">Stored Absent attendance records</small></div>
      <div className="admin-metric"><span className="admin-metric-label">Monthly penalty</span><b className="admin-metric-value">{monthlyPenaltyTotal.toFixed(1)}</b><small className="admin-metric-note">Monthly rule applied per employee</small></div>
    </div>
    <div className="admin-report-note">{workingDayError || (!workingDayRange ? "Loading monthly working-day configurations…" : !workingDayRange.configured ? "Working days are not configured for every month in this period. Configure each month in Settings; no working-day total is assumed." : "Working days count unique configured dates. Arrival rates use recorded attendance entries.")}</div>

    <section className="admin-report-section-title"><div><h2>Attendance trend</h2><p>Counts use the same date and department filters shown above.</p></div></section>
    <AttendanceTrendChart records={reportRecords} granularity={granularity} />

    <section className="admin-report-section-title"><div><h2>Department comparison</h2><p>Compare on-time and delayed arrival rates from recorded check-ins.</p></div></section>
    <DepartmentComparisonChart records={reportRecords} />

  </ReportsLayout>;
}

import { useEffect, useMemo, useState } from "react";
import PageHeader from "../components/common/PageHeader/PageHeader.jsx";
import EmployeeIdentity from "../components/common/EmployeeIdentity/EmployeeIdentity.jsx";
import { adminApi } from "../services/api.js";
import { createCsvBlob } from "../utils/csvExport.js";
import { downloadBlob } from "../utils/pdfExport.js";
import { downloadReportPdf } from "../utils/reportExportBrowser.js";
import { toMonthKey } from "../utils/dateUtils.js";
import { MONTHLY_ATTENDANCE_COLUMNS, monthKeysBetween, paginateMonthlySummaries, summarizeAttendanceRange, summaryExportRows } from "../utils/attendanceSummaryUtils.js";
import MonthlyEmployeeAttendanceDetails from "../components/attendance/MonthlyEmployeeAttendanceDetails/MonthlyEmployeeAttendanceDetails.jsx";
import "./AttendanceSummaryPage.css";

function MonthlyTotalsPagination({ page, pages, onPageChange }) {
  const count = Math.max(1, Number(pages) || 1), current = Math.min(count, Math.max(1, Number(page) || 1));
  const nums = count <= 6 ? Array.from({ length: count }, (_, i) => i + 1) : current <= 4 ? [1, 2, 3, 4, "end", count] : current >= count - 3 ? [1, "start", count - 3, count - 2, count - 1, count] : [1, "start", current - 1, current, current + 1, "end", count];
  return <nav className="admin-att-summary-pagination" aria-label="Employee monthly totals pagination"><span>Page {current} of {count}</span><div><button className="admin-button admin-button--secondary" type="button" disabled={current <= 1} onClick={() => onPageChange(current - 1)}>Previous</button>{nums.map((n, i) => typeof n === "string" ? <span className="admin-pagination-ellipsis" key={n}>{String.fromCharCode(0x2026)}</span> : <button key={`${n}-${i}`} className={`admin-button ${n === current ? "admin-button--primary" : "admin-button--secondary"}`} type="button" aria-current={n === current ? "page" : undefined} onClick={() => onPageChange(n)}>{n}</button>)}<button className="admin-button admin-button--secondary" type="button" disabled={current >= count} onClick={() => onPageChange(current + 1)}>Next</button></div></nav>;
}

const showValue = value => value == null ? "Unavailable" : value;
const asDayValue = value => value == null ? "Unavailable" : `${value} day(s)`;

export default function AttendanceSummaryPage({ employees = [], notify }) {
  const [month, setMonth] = useState(toMonthKey());
  const [employeeSearch, setEmployeeSearch] = useState("");
  const [department, setDepartment] = useState("");
  const [data, setData] = useState(null);
  const [range, setRange] = useState({ from: `${toMonthKey()}-01`, to: new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" }) });
  const initialTotalsRange = { from: `${toMonthKey()}-01`, to: new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" }) };
  const [totalsRange, setTotalsRange] = useState(initialTotalsRange);
  const [appliedTotalsRange, setAppliedTotalsRange] = useState(initialTotalsRange);
  const [totalsData, setTotalsData] = useState([]);
  const [totalsError, setTotalsError] = useState("");
  const [totalsLoading, setTotalsLoading] = useState(false);
  const [rangeReport, setRangeReport] = useState(null);
  const [previousRangeReport, setPreviousRangeReport] = useState(null);
  const [error, setError] = useState("");
  const [comparisonError, setComparisonError] = useState("");
  const [exportError, setExportError] = useState("");
  const [loading, setLoading] = useState(false);
  const [page, setPage] = useState(1);
  const [selectedEmployee, setSelectedEmployee] = useState(null);
  const departments = useMemo(() => [...new Set(employees.map(item => item.department).filter(Boolean))].sort(), [employees]);

  useEffect(() => {
    let active = true;
    setLoading(true); setError("");
    const params = new URLSearchParams({ month });
    if (department) params.set("department", department);
    adminApi.request(`/attendance/monthly?${params}`).then(value => { if (active) setData(value); }).catch(reason => { if (active) setError(reason.message || "Monthly attendance could not be loaded."); }).finally(() => active && setLoading(false));
    return () => { active = false; };
  }, [month, department]);

  useEffect(() => { setPage(1); }, [month, department, employeeSearch]);

  useEffect(() => {
    let active = true;
    if (!validRange(appliedTotalsRange)) { setTotalsError("Choose a valid date range."); setTotalsData([]); return () => { active = false; }; }
    setTotalsLoading(true); setTotalsError("");
    const months = monthKeysBetween(appliedTotalsRange.from, appliedTotalsRange.to);
    Promise.all(months.map(key => {
      const params = new URLSearchParams({ month: key });
      if (department) params.set("department", department);
      return adminApi.request(`/attendance/monthly?${params}`);
    })).then(values => { if (active) setTotalsData(values); })
      .catch(reason => { if (active) { setTotalsData([]); setTotalsError(reason.message || "Attendance totals could not be loaded."); } })
      .finally(() => active && setTotalsLoading(false));
    return () => { active = false; };
  }, [appliedTotalsRange.from, appliedTotalsRange.to, department]);

  useEffect(() => { setPage(1); }, [appliedTotalsRange.from, appliedTotalsRange.to]);

  const summaries = data?.summaries || [];
  const filteredSummaries = useMemo(() => summaries.filter(item => {
    const person = employees.find(employee => (employee.employeeId || employee.id) === item.employeeId);
    return `${item.employeeName || person?.name || ""} ${item.employeeId || ""} ${item.department || person?.department || ""}`.toLowerCase().includes(employeeSearch.trim().toLowerCase());
  }), [summaries, employees, employeeSearch]);
  const today = new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" });
  const rangeLength = periodLength(range);
  const priorRange = useMemo(() => shiftRange(range, rangeLength), [range.from, range.to, rangeLength]);

  useEffect(() => { let active = true; loadComparison(range, priorRange, "", department, setRangeReport, setPreviousRangeReport, setComparisonError, () => active); return () => { active = false; }; }, [range.from, range.to, priorRange.from, priorRange.to, department]);
  async function loadComparison(current, prior, selectedId, selectedDepartment, setCurrent, setPrevious, setMessage, isActive = () => true) {
    setCurrent(null); setPrevious(null); setMessage("");
    if (!validRange(current) || (selectedId && !employees.some(item => (item.employeeId || item.id) === selectedId))) return;
    try {
      const query = period => { const params = new URLSearchParams({ from: period.from, to: period.to }); if (selectedId) params.set("employeeId", selectedId); if (selectedDepartment) params.set("department", selectedDepartment); return adminApi.request(`/reports/attendance?${params}`); };
      const [now, before] = await Promise.all([query(current), query(prior)]);
      if (isActive()) { setCurrent(now); setPrevious(before); }
    } catch (reason) { if (isActive()) setMessage(reason.message || "Attendance comparison could not be loaded."); }
  }

  const totalsSummaries = useMemo(() => summarizeAttendanceRange(totalsData, appliedTotalsRange.from, appliedTotalsRange.to, today), [totalsData, appliedTotalsRange.from, appliedTotalsRange.to, today]);
  const filteredTotals = useMemo(() => totalsSummaries.filter(item => {
    const person = employees.find(employee => (employee.employeeId || employee.id) === item.employeeId);
    return `${item.employeeName || person?.name || ""} ${item.employeeId || ""} ${item.department || person?.department || ""}`.toLowerCase().includes(employeeSearch.trim().toLowerCase());
  }), [totalsSummaries, employees, employeeSearch]);
  const pageData = paginateMonthlySummaries(filteredTotals, page, 10);
  const rowsForEmployee = selectedEmployee ? (data?.records || []).filter(row => row.employeeId === selectedEmployee.employeeId) : [];
  const sum = field => filteredSummaries.reduce((total, item) => total + (Number(item[field]) || 0), 0);
  const allConfigured = data?.configured === true;
  const cards = [
    ["Employees", filteredSummaries.length, "Matching employees"],
    ["Working Days", data?.companyWorkingDays ?? "Not Configured", "Unique company working dates"],
    ["Present Days", sum("presentDays"), "Includes Grace Time and Delayed"],
    ["Approved Leave", allConfigured ? sum("approvedLeaveDays") : "Not Configured", "Approved requests only"],
    ["Absences", sum("absentDays"), "On configured working dates"],
    ["Late Deductions", asDayValue(allConfigured ? sum("lateEntryDeduction") : null), "0.5 day per pair of delayed check-ins"],
    ["Permission Days", "Unavailable", "No permission approval workflow exists"],
    ["Delayed Check-ins", sum("delayedEntries"), "Classification within Present"],
    ["Total Missing Check-outs", sum("missingCheckouts"), "Checked in without a valid checkout"]
  ];
  const comparison = useMemo(() => compareReports(rangeReport, previousRangeReport), [rangeReport, previousRangeReport]);

  function exportCsv() {
    const rows = summaryExportRows(filteredTotals);
    const blob = createCsvBlob({ headers: MONTHLY_ATTENDANCE_COLUMNS, rows, metadata: [["From", appliedTotalsRange.from], ["To", appliedTotalsRange.to], ["Employee search", employeeSearch || "All employees"], ["Department filter", department || "All departments"], ["Generated", new Date().toLocaleString()]] });
    downloadBlob(blob, `attendance-totals-${appliedTotalsRange.from}-to-${appliedTotalsRange.to}.csv`);
    notify?.("success", "Attendance totals exported.");
  }
  async function exportPdf() {
    setExportError("");
    try { await downloadReportPdf({ title: "Employee Attendance Totals", subtitle: `${appliedTotalsRange.from} to ${appliedTotalsRange.to} | Employee search: ${employeeSearch || "All employees"} | Department: ${department || "All departments"}`, columns: MONTHLY_ATTENDANCE_COLUMNS, rows: summaryExportRows(filteredTotals), summary: [["Date range", `${appliedTotalsRange.from} to ${appliedTotalsRange.to}`], ["Permission workflow", "Unavailable"], ["Late deduction policy", "0.5 day per pair of delayed check-ins in each calendar month"]] }, `attendance-totals-${appliedTotalsRange.from}-to-${appliedTotalsRange.to}.pdf`); notify?.("success", "Attendance totals PDF downloaded."); }
    catch (reason) { setExportError(reason.message || "The PDF report could not be created."); notify?.("error", reason.message || "The PDF report could not be created."); }
  }

  return <>
    <PageHeader title="Attendance Summary" description="Monthly employee attendance, leave, absences, late classifications and deductions." actions={<div className="admin-att-summary-actions"><button className="admin-button admin-button--secondary" type="button" onClick={exportCsv} disabled={!filteredTotals.length || totalsLoading}><svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M12 3v12m-5-5 5 5 5-5M4 17v4h16v-4"/><path d="M3 7h4M3 11h3M3 15h4"/></svg>Export CSV</button><button className="admin-button admin-button--primary" type="button" onClick={exportPdf} disabled={!filteredTotals.length || totalsLoading}><svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M6 3h9l4 4v14H6z"/><path d="M14 3v5h5M9 13h7M9 16h5"/></svg>Download PDF</button></div>} />
    <section className="admin-card admin-att-summary-filters"><label className="admin-field">Search employee<input type="search" placeholder="Name, employee ID or department" value={employeeSearch} onChange={event => setEmployeeSearch(event.target.value)} /></label><label className="admin-field">Department<select value={department} onChange={event => setDepartment(event.target.value)}><option value="">All departments</option>{departments.map(item => <option key={item} value={item}>{item}</option>)}</select></label><label className="admin-field">Month<input type="month" value={month} onChange={event => setMonth(event.target.value)} /></label></section>
    {error && <div className="admin-alert" role="alert">{error}</div>}{exportError && <div className="admin-alert" role="alert">{exportError}</div>}
    {loading ? <p className="admin-empty-inline" role="status">Loading monthly attendance…</p> : data && <>
      <section className="admin-metric-grid admin-att-summary-metrics">{cards.map(([label, value, note]) => <article className="admin-metric" key={label}><span className="admin-metric-label">{label}</span><b className="admin-metric-value">{value ?? 0}</b><small className="admin-metric-note">{note}</small></article>)}</section>
      {!data.configured && <p className="admin-att-summary-unconfigured" role="status">Working days are not configured for {month}. Attendance percentages and working-day-based absence totals are unavailable.</p>}
      <section className="admin-card admin-att-summary-comparison"><div className="admin-card-header"><div><h2>Monthly comparison</h2><p>Compare this selected date range with the preceding range of equal length.</p></div></div><RangeInputs value={range} onChange={setRange} label="Monthly comparison" compact />{comparisonError ? <p className="admin-form-error" role="alert">{comparisonError}</p> : comparison ? <ComparisonTable rows={comparison} /> : <p className="admin-empty-inline">Choose a valid date range.</p>}</section>
      <section className="admin-card"><div className="admin-card-header"><div><h2>Employee monthly totals</h2><p>{filteredTotals.length} employees · 10 per page · calculations follow the saved company calendar</p></div></div><div className="admin-att-summary-totals-filters"><RangeInputs value={totalsRange} onChange={setTotalsRange} label="Employee monthly totals date range" /><div className="admin-att-summary-range-actions"><button className="admin-button admin-button--primary" type="button" disabled={!validRange(totalsRange)} onClick={() => setAppliedTotalsRange(totalsRange)}>Apply</button><button className="admin-button admin-button--secondary" type="button" onClick={() => { setTotalsRange(initialTotalsRange); setAppliedTotalsRange(initialTotalsRange); }}>Clear dates</button></div></div>{totalsRange.from && totalsRange.to && totalsRange.from > totalsRange.to && <p className="admin-form-error" role="alert">End Date must be on or after Start Date.</p>}{totalsError && <p className="admin-form-error" role="alert">{totalsError}</p>}{totalsLoading ? <p className="admin-empty-inline" role="status">Loading totals…</p> : <div className="admin-table-wrap"><table className="admin-table admin-att-summary-totals-table"><thead><tr>{MONTHLY_ATTENDANCE_COLUMNS.map(column => <th key={column}>{column}</th>)}</tr></thead><tbody>{pageData.rows.map(item => <tr key={item.employeeId}><td><button type="button" className="admin-button admin-button--text admin-att-summary-employee-link" onClick={() => setSelectedEmployee(item)}><EmployeeIdentity name={item.employeeName} employeeId={item.employeeId} /></button></td><td>{item.department || "—"}</td><td>{showValue(item.totalWorkingDays)}</td><td>{item.presentDays}</td><td>{showValue(item.approvedLeaveDays)}</td><td>{item.absentDays}</td><td>{item.delayedEntries}</td><td>{item.lateEntryDeduction}</td><td>{showValue(item.permissionDays)}</td><td>{showValue(item.halfDays)}</td><td>{item.attendancePercentage == null ? "Unavailable" : `${item.attendancePercentage}%`}</td></tr>)}{!filteredTotals.length && <tr><td colSpan={MONTHLY_ATTENDANCE_COLUMNS.length}>No employee totals match this date range and search.</td></tr>}</tbody></table></div>}<MonthlyTotalsPagination page={pageData.page} pages={pageData.pages} onPageChange={setPage} /></section>
    </>}
    {selectedEmployee && <MonthlyEmployeeAttendanceDetails employee={selectedEmployee} month={month} rows={rowsForEmployee} onClose={() => setSelectedEmployee(null)} />}
  </>;
}

function periodLength(value) {
  if (!validRange(value)) return 0;
  return Math.floor((Date.parse(`${value.to}T00:00:00Z`) - Date.parse(`${value.from}T00:00:00Z`)) / 86400000) + 1;
}

function validRange(value) { return Boolean(value?.from && value?.to && value.from <= value.to); }

function shiftRange(value, days) {
  if (!validRange(value) || !days) return { from: "", to: "" };
  const toKey = date => new Date(date).toISOString().slice(0, 10);
  const fromMs = Date.parse(`${value.from}T00:00:00Z`) - days * 86400000;
  const toMs = Date.parse(`${value.to}T00:00:00Z`) - days * 86400000;
  return { from: toKey(fromMs), to: toKey(toMs) };
}

function compareReports(currentReport, previousReport) {
  if (!currentReport || !previousReport) return null;
  const current = currentReport.summary || {};
  const previous = previousReport.summary || {};
  const measures = [["presentDays", "present"], ["leaveDays", "approvedLeave"], ["absentDays", "absent"], ["delayedEntries", "delayed"], ["permissionDays", "permissionDays"], ["halfDays", "halfDays"], ["deductionDays", "monthlyPenalty"]];
  const rows = measures.map(([key, field]) => ({ key, current: current[field] ?? 0, previous: previous[field] ?? 0 }));
  rows.push({ key: "attendancePercentage", current: current.eligibleAttendanceDays ? Math.round(((current.attendanceCredit) / current.eligibleAttendanceDays) * 100) : null, previous: previous.eligibleAttendanceDays ? Math.round(((previous.attendanceCredit) / previous.eligibleAttendanceDays) * 100) : null });
  return rows.map(row => ({ ...row, difference: row.current == null || row.previous == null ? null : row.current - row.previous, percentageChange: row.current == null || row.previous == null || row.previous === 0 ? null : Math.round((row.current - row.previous) / Math.abs(row.previous) * 100) }));
}

function RangeInputs({ value, onChange, label, compact = false }) {
  return <div className={`admin-att-summary-range${compact ? " admin-att-summary-range--compact" : ""}`} aria-label={label}><label className="admin-field">From<input type="date" value={value.from} max={value.to || undefined} onChange={event => onChange(current => ({ ...current, from: event.target.value }))} /></label><label className="admin-field">To<input type="date" value={value.to} min={value.from || undefined} onChange={event => onChange(current => ({ ...current, to: event.target.value }))} /></label></div>;
}

function ComparisonTable({ rows }) {
  const labels = { presentDays: "Present", leaveDays: "Leave", absentDays: "Absent", delayedEntries: "Delayed", permissionDays: "Permission", halfDays: "Half-days", deductionDays: "Deduction days", attendancePercentage: "Attendance %" };
  return <div className="admin-table-wrap"><table className="admin-table"><thead><tr><th>Measure</th><th>Previous range</th><th>Selected range</th><th>Difference</th><th>Change</th></tr></thead><tbody>{rows.map(item => <tr key={item.key}><td>{labels[item.key]}</td><td>{item.previous == null ? "Unavailable" : item.key === "attendancePercentage" ? `${item.previous}%` : item.previous}</td><td>{item.current == null ? "Unavailable" : item.key === "attendancePercentage" ? `${item.current}%` : item.current}</td><td>{item.difference == null ? "Unavailable" : item.key === "attendancePercentage" ? `${item.difference > 0 ? "+" : ""}${item.difference} pp` : `${item.difference > 0 ? "+" : ""}${item.difference}`}</td><td>{item.percentageChange == null ? "Unavailable" : `${item.percentageChange > 0 ? "+" : ""}${item.percentageChange}%`}</td></tr>)}</tbody></table></div>;
}

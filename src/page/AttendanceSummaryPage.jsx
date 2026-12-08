import { useEffect, useMemo, useState } from "react";
import PageHeader from "../components/common/PageHeader/PageHeader.jsx";
import { adminApi } from "../services/api.js";
import { createCsvBlob } from "../utils/csvExport.js";
import { downloadBlob } from "../utils/pdfExport.js";
import { downloadReportPdf } from "../utils/reportExportBrowser.js";
import { toMonthKey } from "../utils/dateUtils.js";
import { MONTHLY_ATTENDANCE_COLUMNS, paginateMonthlySummaries, summaryExportRows } from "../utils/attendanceSummaryUtils.js";
import MonthlyEmployeeAttendanceDetails from "../components/attendance/MonthlyEmployeeAttendanceDetails/MonthlyEmployeeAttendanceDetails.jsx";
import "./AttendanceSummaryPage.css";

const showValue = value => value == null ? "Unavailable" : value;
const asDayValue = value => value == null ? "Unavailable" : `${value} day(s)`;

export default function AttendanceSummaryPage({ employees = [] }) {
  const [employeeSearch, setEmployeeSearch] = useState("");
  const [department, setDepartment] = useState("");
  const [data, setData] = useState(null);
  const today = new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" });
  const [totalsRange, setTotalsRange] = useState({ from: `${toMonthKey()}-01`, to: today });
  const [appliedRange, setAppliedRange] = useState({ from: `${toMonthKey()}-01`, to: today });
  const [error, setError] = useState("");
  const [rangeError, setRangeError] = useState("");
  const [exportError, setExportError] = useState("");
  const [loading, setLoading] = useState(false);
  const [page, setPage] = useState(1);
  const [selectedEmployee, setSelectedEmployee] = useState(null);
  const departments = useMemo(() => [...new Set(employees.map(item => item.department).filter(Boolean))].sort(), [employees]);
  const rangeMonths = useMemo(() => monthKeysBetween(appliedRange.from, appliedRange.to), [appliedRange.from, appliedRange.to]);

  useEffect(() => {
    let active = true;
    async function loadMonths() {
      setLoading(true); setError("");
      try {
        const months = monthKeysBetween(appliedRange.from, appliedRange.to);
        const results = await Promise.all(months.map(monthKey => {
          const params = new URLSearchParams({ month: monthKey });
          if (department) params.set("department", department);
          return adminApi.request(`/attendance/monthly?${params}`);
        }));
        if (active) setData({ ...results.at(-1), monthConfigurations: Object.fromEntries(months.map((key, index) => [key, { configured: results[index]?.configured === true, workingDays: results[index]?.companyWorkingDays || 0 }])), summaries: results.flatMap(result => result.summaries || []), records: results.flatMap(result => result.records || []) });
      } catch (reason) { if (active) setError(reason.message || "Monthly attendance could not be loaded."); }
      finally { if (active) setLoading(false); }
    }
    if (validRange(appliedRange)) loadMonths();
    return () => { active = false; };
  }, [appliedRange.from, appliedRange.to, department]);

  useEffect(() => { setPage(1); }, [department, employeeSearch, appliedRange.from, appliedRange.to]);

  const summaries = data?.summaries || [];
  const filteredSummaries = useMemo(() => {
    const byEmployee = new Map();
    for (const item of summaries) {
      const person = employees.find(employee => (employee.employeeId || employee.id) === item.employeeId);
      const key = `${item.employeeName || person?.name || ""} ${item.employeeId || ""} ${item.department || person?.department || ""}`.toLowerCase();
      if (!key.includes(employeeSearch.trim().toLowerCase())) continue;
      const accumulated = byEmployee.get(item.employeeId) || { ...item, presentDays: 0, approvedLeaveDays: 0, absentDays: 0, delayedEntries: 0, halfDays: 0, eligibleWorkingDays: 0, attendanceCredit: 0, missingCheckouts: 0 };
      accumulated.presentDays += Number(item.presentDays) || 0;
      accumulated.approvedLeaveDays += Number(item.approvedLeaveDays) || 0;
      accumulated.absentDays += Number(item.absentDays) || 0;
      accumulated.delayedEntries += Number(item.delayedEntries) || 0;
      accumulated.halfDays += Number(item.halfDays) || 0;
      accumulated.eligibleWorkingDays += Number(item.eligibleWorkingDays) || 0;
      accumulated.attendanceCredit += Number(item.attendanceCredit) || 0;
      accumulated.missingCheckouts += Number(item.missingCheckouts) || 0;
      accumulated.totalWorkingDays = (Number(accumulated.totalWorkingDays) || 0) + (Number(item.totalWorkingDays) || 0);
      accumulated.lateEntryDeduction = (Number(accumulated.lateEntryDeduction) || 0) + (Number(item.lateEntryDeduction) || 0);
      byEmployee.set(item.employeeId, accumulated);
    }
    return [...byEmployee.values()].map(item => ({ ...item, attendancePercentage: item.eligibleWorkingDays ? Math.min(100, Math.round(item.attendanceCredit / item.eligibleWorkingDays * 100)) : null }));
  }, [summaries, employees, employeeSearch]);
  const filteredRecords = useMemo(() => (data?.records || []).filter(row => row.date >= appliedRange.from && row.date <= appliedRange.to), [data, appliedRange.from, appliedRange.to]);
  const periodSummaries = useMemo(() => {
    const grouped = new Map();
    for (const record of filteredRecords) {
      const summary = grouped.get(record.employeeId) || filteredSummaries.find(item => item.employeeId === record.employeeId);
      if (!summary) continue;
      const row = grouped.get(record.employeeId) || { ...summary, presentDays: 0, approvedLeaveDays: 0, absentDays: 0, delayedEntries: 0, halfDays: 0, lateEntryDeduction: 0, totalWorkingDays: 0, missingCheckouts: 0, permissionDays: null, attendanceCredit: 0 };
      if (["Present", "Grace Time", "Delayed", "Absent", "Half-day"].includes(record.status)) row.totalWorkingDays += 1;
      if (["Present", "Grace Time", "Delayed"].includes(record.status)) row.presentDays += 1;
      if (record.status === "Approved Leave") row.approvedLeaveDays += 1;
      if (record.status === "Absent") row.absentDays += 1;
      if (record.status === "Delayed") row.delayedEntries += 1;
      if (record.status === "Half-day") row.halfDays += 1;
      if (["Present", "Grace Time", "Delayed"].includes(record.status)) row.attendanceCredit += 1;
      if (record.status === "Half-day") row.attendanceCredit += .5;
      if (record.incompleteCheckout) row.missingCheckouts += 1;
      grouped.set(record.employeeId, row);
    }
    return [...grouped.values()].map(row => ({ ...row, attendancePercentage: row.totalWorkingDays ? Math.min(100, Math.round(row.attendanceCredit / row.totalWorkingDays * 100)) : null }));
  }, [filteredRecords, filteredSummaries]);
  const pageData = paginateMonthlySummaries(periodSummaries, page, 10);
  const rowsForEmployee = selectedEmployee ? filteredRecords.filter(row => row.employeeId === selectedEmployee.employeeId) : [];
  const sum = field => periodSummaries.reduce((total, item) => total + (Number(item[field]) || 0), 0);
  const allConfigured = rangeMonths.length > 0 && rangeMonths.every(key => data?.monthConfigurations?.[key]?.configured);
  const cards = [
    ["Employees", periodSummaries.length, "Matching employees"],
    ["Working Days", rangeMonths.length && rangeMonths.every(key => data?.monthConfigurations?.[key]?.configured) ? rangeMonths.reduce((total, key) => total + (data?.monthConfigurations?.[key]?.workingDays || 0), 0) : "Not Configured", "Unique company working dates"],
    ["Present Days", sum("presentDays"), "Includes Grace Time and Delayed"],
    ["Approved Leave", allConfigured ? sum("approvedLeaveDays") : "Not Configured", "Approved requests only"],
    ["Absences", sum("absentDays"), "On configured working dates"],
    ["Late Deductions", asDayValue(allConfigured ? sum("lateEntryDeduction") : null), "0.5 day per pair of delayed check-ins"],
    ["Permission Days", "Unavailable", "No permission approval workflow exists"],
    ["Delayed Check-ins", sum("delayedEntries"), "Classification within Present"],
    ["Total Missing Check-outs", sum("missingCheckouts"), "Checked in without a valid checkout"]
  ];

  function applyDateRange() {
    if (!validRange(totalsRange)) { setRangeError("Choose a valid date range."); return; }
    if (monthKeysBetween(totalsRange.from, totalsRange.to).length > 12) { setRangeError("Choose a date range of 12 months or less."); return; }
    setRangeError(""); setAppliedRange(totalsRange); setPage(1);
  }
  function exportCsv() {
    const rows = summaryExportRows(periodSummaries);
    const blob = createCsvBlob({ headers: MONTHLY_ATTENDANCE_COLUMNS, rows, metadata: [["Date range", `${appliedRange.from} to ${appliedRange.to}`], ["Employee search", employeeSearch || "All employees"], ["Department filter", department || "All departments"], ["Generated", new Date().toLocaleString()]] });
    downloadBlob(blob, `attendance-summary-${appliedRange.from}-${appliedRange.to}.csv`);
  }
  async function exportPdf() {
    setExportError("");
    try { await downloadReportPdf({ title: "Attendance Summary", subtitle: `${appliedRange.from} to ${appliedRange.to} | Employee search: ${employeeSearch || "All employees"} | Department: ${department || "All departments"}`, columns: MONTHLY_ATTENDANCE_COLUMNS, rows: summaryExportRows(periodSummaries), summary: [["Working days", cards[1][1]], ["Permission workflow", "Unavailable"], ["Late deduction policy", "0.5 day per pair of delayed check-ins"]] }, `attendance-summary-${appliedRange.from}-${appliedRange.to}.pdf`); }
    catch (reason) { setExportError(reason.message || "The PDF report could not be created."); }
  }

  return <>
    <PageHeader title="Attendance Summary" description="Monthly employee attendance, leave, absences, late classifications and deductions." actions={<div className="admin-att-summary-actions"><button className="admin-button admin-button--secondary" type="button" onClick={exportCsv} disabled={!filteredSummaries.length}>Download CSV</button><button className="admin-button admin-button--primary" type="button" onClick={exportPdf} disabled={!filteredSummaries.length}>Download PDF</button></div>} />
<section className="admin-card admin-att-summary-filters"><label className="admin-field">Search employee<input type="search" placeholder="Name, employee ID or department" value={employeeSearch} onChange={event => setEmployeeSearch(event.target.value)} /></label><label className="admin-field">Department<select value={department} onChange={event => setDepartment(event.target.value)}><option value="">All departments</option>{departments.map(item => <option key={item} value={item}>{item}</option>)}</select></label></section>
    {error && <div className="admin-alert" role="alert">{error}</div>}{exportError && <div className="admin-alert" role="alert">{exportError}</div>}
    {loading ? <p className="admin-empty-inline" role="status">Loading monthly attendanceâ€¦</p> : data && <>
      <section className="admin-metric-grid admin-att-summary-metrics">{cards.map(([label, value, note]) => <article className="admin-metric" key={label}><span className="admin-metric-label">{label}</span><b className="admin-metric-value">{value ?? 0}</b><small className="admin-metric-note">{note}</small></article>)}</section>
      {!data.configured && <p className="admin-att-summary-unconfigured" role="status">Working days are not configured for {appliedRange.from} to {appliedRange.to}. Attendance percentages and working-day-based absence totals are unavailable.</p>}
      <section className="admin-card"><div className="admin-card-header"><div><h2>Employee monthly totals</h2><p>{filteredSummaries.length} employees · 10 per page · calculations follow the selected date range.</p></div></div><div className="admin-att-summary-totals-filters"><label className="admin-field">From Date<input type="date" value={totalsRange.from} max={totalsRange.to || undefined} onChange={event => setTotalsRange(value => ({ ...value, from: event.target.value }))} /></label><label className="admin-field">To Date<input type="date" value={totalsRange.to} min={totalsRange.from || undefined} onChange={event => setTotalsRange(value => ({ ...value, to: event.target.value }))} /></label><button className="admin-button admin-button--primary" type="button" onClick={applyDateRange} disabled={loading}>Apply range</button></div>{rangeError && <p className="admin-form-error admin-att-summary-range-error" role="alert">{rangeError}</p>}<div className="admin-table-wrap"><table className="admin-table"><thead><tr>{MONTHLY_ATTENDANCE_COLUMNS.map(column => <th key={column}>{column}</th>)}</tr></thead><tbody>{pageData.rows.map(item => <tr key={item.employeeId}><td><button type="button" className="admin-button admin-button--text admin-att-summary-employee-link" onClick={() => setSelectedEmployee(item)}>{item.employeeName} | {item.employeeId}</button></td><td>{item.department || "—"}</td><td>{showValue(item.totalWorkingDays)}</td><td>{item.presentDays}</td><td>{showValue(item.approvedLeaveDays)}</td><td>{item.absentDays}</td><td>{item.delayedEntries}</td><td>{showValue(item.lateEntryDeduction)}</td><td>{showValue(item.permissionDays)}</td><td>{showValue(item.halfDays)}</td><td>{item.attendancePercentage == null ? "Unavailable" : `${item.attendancePercentage}%`}</td></tr>)}{!periodSummaries.length && <tr><td colSpan={MONTHLY_ATTENDANCE_COLUMNS.length}>No employee totals match these filters.</td></tr>}</tbody></table></div><div className="admin-att-summary-pagination"><span>Page {pageData.page} of {pageData.pages}</span><button className="admin-button admin-button--secondary" type="button" disabled={pageData.page <= 1} onClick={() => setPage(value => Math.max(1, value - 1))}>Previous</button>{Array.from({ length: pageData.pages }, (_, index) => index + 1).map(number => <button key={number} className={`admin-button ${number === pageData.page ? "admin-button--primary" : "admin-button--secondary"}`} aria-current={number === pageData.page ? "page" : undefined} type="button" onClick={() => setPage(number)}>{number}</button>)}<button className="admin-button admin-button--secondary" type="button" disabled={pageData.page >= pageData.pages} onClick={() => setPage(value => Math.min(pageData.pages, value + 1))}>Next</button></div></section>
    </>}
    {selectedEmployee && <MonthlyEmployeeAttendanceDetails employee={selectedEmployee} month={appliedRange.from.slice(0, 7)} rows={rowsForEmployee} onClose={() => setSelectedEmployee(null)} />}
  </>;
}

function validRange(value) { return Boolean(value?.from && value?.to && value.from <= value.to); }
function monthKeysBetween(from, to) {
  if (!validRange({ from, to })) return [];
  const [year, month] = from.slice(0, 7).split("-").map(Number);
  const [endYear, endMonth] = to.slice(0, 7).split("-").map(Number);
  const keys = [];
  for (let y = year, m = month; y < endYear || (y === endYear && m <= endMonth);) {
    keys.push(`${y}-${String(m).padStart(2, "0")}`);
    m += 1; if (m > 12) { m = 1; y += 1; }
  }
  return keys;
}

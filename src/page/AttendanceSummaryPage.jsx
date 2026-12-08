import { useEffect, useMemo, useState } from "react";
import PageHeader from "../components/common/PageHeader/PageHeader.jsx";
import { adminApi } from "../services/api.js";
import { createCsvBlob } from "../utils/csvExport.js";
import { downloadBlob } from "../utils/pdfExport.js";
import { downloadReportPdf } from "../utils/reportExportBrowser.js";
import { toMonthKey } from "../utils/dateUtils.js";
import { MONTHLY_ATTENDANCE_COLUMNS, monthKeysBetween, paginateMonthlySummaries, summaryExportRows } from "../utils/attendanceSummaryUtils.js";
import MonthlyEmployeeAttendanceDetails from "../components/attendance/MonthlyEmployeeAttendanceDetails/MonthlyEmployeeAttendanceDetails.jsx";
import "./AttendanceSummaryPage.css";

const showValue = value => value == null ? "Unavailable" : value;
const asDayValue = value => value == null ? "Unavailable" : `${value} day(s)`;
const localDateKey = () => new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());

export default function AttendanceSummaryPage({ employees = [] }) {
  const currentMonth = toMonthKey();
  const today = localDateKey();
  const [employeeSearch, setEmployeeSearch] = useState("");
  const [department, setDepartment] = useState("");
  const [data, setData] = useState(null);
  const [dates, setDates] = useState({ from: `${currentMonth}-01`, to: today });
  const [appliedDates, setAppliedDates] = useState({ from: `${currentMonth}-01`, to: today });
  const [error, setError] = useState("");
  const [rangeError, setRangeError] = useState("");
  const [exportError, setExportError] = useState("");
  const [loading, setLoading] = useState(false);
  const [page, setPage] = useState(1);
  const [selectedEmployee, setSelectedEmployee] = useState(null);
  const departments = useMemo(() => [...new Set(employees.map(item => item.department).filter(Boolean))].sort(), [employees]);
  const months = useMemo(() => monthKeysBetween(appliedDates.from, appliedDates.to), [appliedDates.from, appliedDates.to]);

  useEffect(() => {
    if (!isValidRange(appliedDates)) return undefined;
    let active = true;
    async function loadRange() {
      setLoading(true);
      setError("");
      try {
        const results = await Promise.all(months.map(month => {
          const params = new URLSearchParams({ month });
          if (department) params.set("department", department);
          return adminApi.request(`/attendance/monthly?${params}`);
        }));
        if (!active) return;
        setData({
          monthConfigurations: Object.fromEntries(months.map((month, index) => [month, {
            configured: results[index]?.configured === true,
            workingDays: results[index]?.companyWorkingDays || 0
          }])),
          records: results.flatMap(result => result.records || [])
        });
      } catch (reason) {
        if (active) setError(reason.message || "Attendance totals could not be loaded.");
      } finally {
        if (active) setLoading(false);
      }
    }
    loadRange();
    return () => { active = false; };
  }, [appliedDates.from, appliedDates.to, department, months]);

  useEffect(() => { setPage(1); }, [employeeSearch, department, appliedDates.from, appliedDates.to]);

  const records = useMemo(() => (data?.records || []).filter(row => row.date >= appliedDates.from && row.date <= appliedDates.to), [data, appliedDates.from, appliedDates.to]);
  const periodSummaries = useMemo(() => summarizeEmployeeRecords(records, employees, employeeSearch), [records, employees, employeeSearch]);
  const pageData = paginateMonthlySummaries(periodSummaries, page, 10);
  const rowsForEmployee = selectedEmployee ? records.filter(row => row.employeeId === selectedEmployee.employeeId) : [];
  const configured = months.length > 0 && months.every(month => data?.monthConfigurations?.[month]?.configured);
  const workingDays = configured ? months.reduce((sum, month) => sum + (data?.monthConfigurations?.[month]?.workingDays || 0), 0) : null;
  const sum = field => periodSummaries.reduce((total, item) => total + (Number(item[field]) || 0), 0);
  const cards = [
    ["Employees", periodSummaries.length, "Matching employees"],
    ["Working Days", workingDays ?? "Not Configured", "Unique company working dates in range"],
    ["Present Days", sum("presentDays"), "Includes Grace Time and Delayed"],
    ["Approved Leave", configured ? sum("approvedLeaveDays") : "Not Configured", "Approved requests only"],
    ["Absences", sum("absentDays"), "On configured working dates"],
    ["Late Deductions", asDayValue(configured ? sum("lateEntryDeduction") : null), "0.5 day per pair of delayed check-ins"],
    ["Permission Days", "Unavailable", "No permission approval workflow exists"],
    ["Delayed Check-ins", sum("delayedEntries"), "Classification within Present"],
    ["Total Missing Check-outs", sum("missingCheckouts"), "Checked in without a valid checkout"]
  ];

  function applyDates() {
    setRangeError("");
    if (!isValidRange(dates)) { setRangeError("End Date must be the same as or later than Start Date."); return; }
    if (monthKeysBetween(dates.from, dates.to).length > 12) { setRangeError("Choose a date range of 12 months or less."); return; }
    setAppliedDates({ ...dates });
    setPage(1);
  }

  function clearDates() {
    const defaults = { from: `${currentMonth}-01`, to: today };
    setDates(defaults);
    setAppliedDates(defaults);
    setRangeError("");
    setPage(1);
  }

  function exportCsv() {
    const blob = createCsvBlob({
      headers: MONTHLY_ATTENDANCE_COLUMNS,
      rows: summaryExportRows(periodSummaries),
      metadata: [["Date range", `${appliedDates.from} to ${appliedDates.to}`], ["Employee search", employeeSearch || "All employees"], ["Department filter", department || "All departments"], ["Generated", new Date().toLocaleString()]]
    });
    downloadBlob(blob, `attendance-summary-${appliedDates.from}-${appliedDates.to}.csv`);
  }

  async function exportPdf() {
    setExportError("");
    try {
      await downloadReportPdf({
        title: "Attendance Summary",
        subtitle: `${appliedDates.from} to ${appliedDates.to} | Employee search: ${employeeSearch || "All employees"} | Department: ${department || "All departments"}`,
        columns: MONTHLY_ATTENDANCE_COLUMNS,
        rows: summaryExportRows(periodSummaries),
        summary: [["Company working days", workingDays ?? "Not Configured"], ["Permission workflow", "Unavailable"], ["Late deduction policy", "0.5 day per pair of delayed check-ins"]]
      }, `attendance-summary-${appliedDates.from}-${appliedDates.to}.pdf`);
    } catch (reason) { setExportError(reason.message || "The PDF report could not be created."); }
  }

  return <>
    <PageHeader title="Attendance Summary" description="Attendance totals and classifications for the selected period." actions={<div className="admin-att-summary-actions"><button className="admin-button admin-button--secondary" type="button" onClick={exportCsv} disabled={!periodSummaries.length}>Download CSV</button><button className="admin-button admin-button--primary" type="button" onClick={exportPdf} disabled={!periodSummaries.length}>Download PDF</button></div>} />
    <section className="admin-card admin-att-summary-filters"><label className="admin-field">Search employee<input type="search" placeholder="Name, employee ID or department" value={employeeSearch} onChange={event => setEmployeeSearch(event.target.value)} /></label><label className="admin-field">Department<select value={department} onChange={event => setDepartment(event.target.value)}><option value="">All departments</option>{departments.map(item => <option key={item} value={item}>{item}</option>)}</select></label></section>
    {error && <div className="admin-alert" role="alert">{error}</div>}{exportError && <div className="admin-alert" role="alert">{exportError}</div>}
    {loading ? <p className="admin-empty-inline" role="status">Loading attendance totalsâ€¦</p> : data && <>
      <section className="admin-metric-grid admin-att-summary-metrics">{cards.map(([label, value, note]) => <article className="admin-metric" key={label}><span className="admin-metric-label">{label}</span><b className="admin-metric-value">{value ?? 0}</b><small className="admin-metric-note">{note}</small></article>)}</section>
      {!configured && <p className="admin-att-summary-unconfigured" role="status">Working-day-based attendance totals are unavailable because one or more selected months are not configured.</p>}
      <section className="admin-card admin-att-summary-totals">
        <div className="admin-card-header"><div><h2>Employee monthly totals</h2><p>{periodSummaries.length} employees Â· 10 per page Â· exact selected date range</p></div></div>
        <div className="admin-att-summary-totals-filters"><label className="admin-field">Start Date<input type="date" value={dates.from} max={dates.to || undefined} onChange={event => setDates(value => ({ ...value, from: event.target.value }))} /></label><label className="admin-field">End Date<input type="date" value={dates.to} min={dates.from || undefined} onChange={event => setDates(value => ({ ...value, to: event.target.value }))} /></label><button className="admin-button admin-button--primary" type="button" onClick={applyDates} disabled={loading}>Apply</button><button className="admin-button admin-button--secondary" type="button" onClick={clearDates} disabled={loading}>Clear dates</button></div>
        {rangeError && <p className="admin-form-error admin-att-summary-range-error" role="alert">{rangeError}</p>}
        <div className="admin-table-wrap"><table className="admin-table"><thead><tr>{MONTHLY_ATTENDANCE_COLUMNS.map(column => <th key={column}>{column}</th>)}</tr></thead><tbody>{pageData.rows.map(item => <tr key={item.employeeId}><td><button type="button" className="admin-button admin-button--text admin-att-summary-employee-link" onClick={() => setSelectedEmployee(item)}>{item.employeeName} | {item.employeeId}</button></td><td>{item.department || "â€”"}</td><td>{showValue(item.totalWorkingDays)}</td><td>{item.presentDays}</td><td>{showValue(item.approvedLeaveDays)}</td><td>{item.absentDays}</td><td>{item.delayedEntries}</td><td>{showValue(item.lateEntryDeduction)}</td><td>{showValue(item.permissionDays)}</td><td>{showValue(item.halfDays)}</td><td>{item.attendancePercentage == null ? "Unavailable" : `${item.attendancePercentage}%`}</td></tr>)}{!periodSummaries.length && <tr><td colSpan={MONTHLY_ATTENDANCE_COLUMNS.length}>No employee totals match the selected dates and filters.</td></tr>}</tbody></table></div>
        <div className="admin-att-summary-pagination"><span>Page {pageData.page} of {pageData.pages}</span><button className="admin-button admin-button--secondary" type="button" disabled={pageData.page <= 1} onClick={() => setPage(value => Math.max(1, value - 1))}>Previous</button>{Array.from({ length: pageData.pages }, (_, index) => index + 1).map(number => <button key={number} className={`admin-button ${number === pageData.page ? "admin-button--primary" : "admin-button--secondary"}`} aria-current={number === pageData.page ? "page" : undefined} type="button" onClick={() => setPage(number)}>{number}</button>)}<button className="admin-button admin-button--secondary" type="button" disabled={pageData.page >= pageData.pages} onClick={() => setPage(value => Math.min(pageData.pages, value + 1))}>Next</button></div>
      </section>
    </>}
    {selectedEmployee && <MonthlyEmployeeAttendanceDetails employee={selectedEmployee} month={appliedDates.from.slice(0, 7)} rows={rowsForEmployee} onClose={() => setSelectedEmployee(null)} />}
  </>;
}

function summarizeEmployeeRecords(records, employees, search) {
  const employeesByNumber = new Map(employees.map(item => [String(item.employeeId || item.id), item]));
  const grouped = new Map();
  for (const record of records) {
    const employee = employeesByNumber.get(String(record.employeeId));
    const employeeName = record.employeeName || employee?.name || "Staff member";
    const department = record.department || employee?.department || "";
    const searchable = `${employeeName} ${record.employeeId} ${department}`.toLowerCase();
    if (!searchable.includes(search.trim().toLowerCase())) continue;
    const row = grouped.get(record.employeeId) || { employeeId: record.employeeId, employeeName, department, presentDays: 0, approvedLeaveDays: 0, absentDays: 0, delayedEntries: 0, halfDays: 0, totalWorkingDays: 0, missingCheckouts: 0, lateEntryDeduction: 0, permissionDays: null, attendanceCredit: 0 };
    if (["Present", "Grace Time", "Delayed", "Absent", "Half-day"].includes(record.status)) row.totalWorkingDays += 1;
    if (["Present", "Grace Time", "Delayed"].includes(record.status)) row.presentDays += 1;
    if (record.status === "Approved Leave") row.approvedLeaveDays += 1;
    if (record.status === "Absent") row.absentDays += 1;
    if (record.status === "Delayed") row.delayedEntries += 1;
    if (record.status === "Half-day") row.halfDays += 1;
    if (["Present", "Grace Time", "Delayed"].includes(record.status)) row.attendanceCredit += 1;
    if (record.status === "Half-day") row.attendanceCredit += 0.5;
    if (record.incompleteCheckout) row.missingCheckouts += 1;
    grouped.set(record.employeeId, row);
  }
  return [...grouped.values()].map(row => ({ ...row, attendancePercentage: row.totalWorkingDays ? Math.min(100, Math.round(row.attendanceCredit / row.totalWorkingDays * 100)) : null }));
}

function isValidRange(value) { return Boolean(value?.from && value?.to && value.from <= value.to); }


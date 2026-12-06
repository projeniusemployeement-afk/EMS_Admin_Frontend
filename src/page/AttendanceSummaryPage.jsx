import { useEffect, useMemo, useState } from "react";
import PageHeader from "../components/common/PageHeader/PageHeader.jsx";
import { adminApi } from "../services/api.js";
import { createCsvBlob } from "../utils/csvExport.js";
import { downloadBlob } from "../utils/pdfExport.js";
import { downloadReportPdf } from "../utils/reportExportBrowser.js";
import { toMonthKey } from "../utils/dateUtils.js";
import { compareMonthlySummaries, MONTHLY_ATTENDANCE_COLUMNS, paginateMonthlySummaries, previousMonthKey, summaryExportRows } from "../utils/attendanceSummaryUtils.js";
import MonthlyEmployeeAttendanceDetails from "../components/attendance/MonthlyEmployeeAttendanceDetails/MonthlyEmployeeAttendanceDetails.jsx";
import "./AttendanceSummaryPage.css";

const showValue = value => value == null ? "Unavailable" : value;
const asDayValue = value => value == null ? "Unavailable" : `${value} day(s)`;

export default function AttendanceSummaryPage({ employees = [] }) {
  const [month, setMonth] = useState(toMonthKey());
  const [employeeId, setEmployeeId] = useState("");
  const [department, setDepartment] = useState("");
  const [data, setData] = useState(null);
  const [previousData, setPreviousData] = useState(null);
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
    if (employeeId) params.set("employeeId", employeeId);
    if (department) params.set("department", department);
    adminApi.request(`/attendance/monthly?${params}`).then(value => { if (active) setData(value); }).catch(reason => { if (active) setError(reason.message || "Monthly attendance could not be loaded."); }).finally(() => active && setLoading(false));
    return () => { active = false; };
  }, [month, employeeId, department]);

  useEffect(() => { setPage(1); }, [month, employeeId, department]);

  useEffect(() => {
    let active = true;
    const previousMonth = previousMonthKey(month);
    setPreviousData(null);
    if (!previousMonth) { setPreviousData(null); return undefined; }
    setComparisonError("");
    const params = new URLSearchParams({ month: previousMonth });
    if (employeeId) params.set("employeeId", employeeId);
    if (department) params.set("department", department);
    adminApi.request(`/attendance/monthly?${params}`).then(value => { if (active) setPreviousData(value); }).catch(reason => { if (active) { setPreviousData(null); setComparisonError(reason.message || "Previous month could not be loaded."); } });
    return () => { active = false; };
  }, [month, employeeId, department]);

  const summaries = data?.summaries || [];
  const pageData = paginateMonthlySummaries(summaries, page, 10);
  const rowsForEmployee = selectedEmployee ? (data?.records || []).filter(row => row.employeeId === selectedEmployee.employeeId) : [];
  const sum = field => summaries.reduce((total, item) => total + (Number(item[field]) || 0), 0);
  const allConfigured = data?.configured === true;
  const cards = [
    ["Employees", summaries.length, "Matching employees"],
    ["Working Days", data?.companyWorkingDays ?? "Not Configured", "Unique company working dates"],
    ["Present Days", sum("presentDays"), "Includes Grace Time and Delayed"],
    ["Approved Leave", allConfigured ? sum("approvedLeaveDays") : "Not Configured", "Approved requests only"],
    ["Absences", sum("absentDays"), "On configured working dates"],
    ["Late Deductions", asDayValue(allConfigured ? sum("lateEntryDeduction") : null), "0.5 day per pair of delayed check-ins"],
    ["Permission Days", "Unavailable", "No permission approval workflow exists"],
    ["Delayed Check-ins", sum("delayedEntries"), "Classification within Present"],
    ["Total Missing Check-outs", sum("missingCheckouts"), "Checked in without a valid checkout"]
  ];
  const comparison = useMemo(() => compareMonthlySummaries(data, previousData, employeeId), [data, previousData, employeeId]);

  function exportCsv() {
    const rows = summaryExportRows(summaries);
    const blob = createCsvBlob({ headers: MONTHLY_ATTENDANCE_COLUMNS, rows, metadata: [["Month", month], ["Employee filter", employeeId || "All employees"], ["Department filter", department || "All departments"], ["Generated", new Date().toLocaleString()]] });
    downloadBlob(blob, `monthly-attendance-${month}.csv`);
  }
  async function exportPdf() {
    setExportError("");
    try { await downloadReportPdf({ title: "Monthly Attendance Report", subtitle: `${month} · Employee: ${employees.find(item => item.employeeId === employeeId)?.name || "All employees"} · Department: ${department || "All departments"}`, columns: MONTHLY_ATTENDANCE_COLUMNS, rows: summaryExportRows(summaries), summary: [["Company working days", data?.companyWorkingDays ?? "Not Configured"], ["Permission workflow", "Unavailable"], ["Late deduction policy", "0.5 day per pair of delayed check-ins"]] }, `monthly-attendance-${month}.pdf`); }
    catch (reason) { setExportError(reason.message || "The PDF report could not be created."); }
  }

  return <>
    <PageHeader title="Attendance Summary" description="Monthly employee attendance, leave, absences, late classifications and deductions." actions={<div className="admin-att-summary-actions"><button className="admin-button admin-button--secondary" type="button" onClick={exportCsv} disabled={!summaries.length}>Download CSV</button><button className="admin-button admin-button--primary" type="button" onClick={exportPdf} disabled={!summaries.length}>Download PDF</button></div>} />
    <section className="admin-card admin-att-summary-filters"><label className="admin-field">Employee<select value={employeeId} onChange={event => setEmployeeId(event.target.value)}><option value="">All employees</option>{employees.map(item => <option key={item.id} value={item.employeeId || item.id}>{item.name} · {item.employeeId || item.id}</option>)}</select></label><label className="admin-field">Department<select value={department} onChange={event => setDepartment(event.target.value)}><option value="">All departments</option>{departments.map(item => <option key={item} value={item}>{item}</option>)}</select></label><label className="admin-field">Month<input type="month" value={month} onChange={event => setMonth(event.target.value)} /></label></section>
    {error && <div className="admin-alert" role="alert">{error}</div>}{exportError && <div className="admin-alert" role="alert">{exportError}</div>}
    {loading ? <p className="admin-empty-inline" role="status">Loading monthly attendance…</p> : data && <>
      <section className="admin-metric-grid admin-att-summary-metrics">{cards.map(([label, value, note]) => <article className="admin-metric" key={label}><span className="admin-metric-label">{label}</span><b className="admin-metric-value">{value ?? 0}</b><small className="admin-metric-note">{note}</small></article>)}</section>
      {!data.configured && <p className="admin-att-summary-unconfigured" role="status">Working days are not configured for {month}. Attendance percentages and working-day-based absence totals are unavailable.</p>}
      <section className="admin-card admin-att-summary-comparison"><div className="admin-card-header"><div><h2>Monthly comparison</h2><p>{month} compared with {previousMonthKey(month)} · {employeeId ? "Selected employee" : department || "All employees"}</p></div></div>{comparisonError ? <p className="admin-form-error" role="alert">{comparisonError}</p> : comparison ? <div className="admin-table-wrap"><table className="admin-table"><thead><tr><th>Measure</th><th>Previous</th><th>Selected</th><th>Difference</th><th>Change</th></tr></thead><tbody>{comparison.map(item => <tr key={item.key}><td>{({ presentDays: "Present", leaveDays: "Leave", absentDays: "Absent", delayedEntries: "Delayed", permissionDays: "Permission", halfDays: "Half-days", deductionDays: "Deduction days", attendancePercentage: "Attendance %" })[item.key]}</td><td>{item.previous == null ? "Unavailable" : item.key === "attendancePercentage" ? `${item.previous}%` : item.previous}</td><td>{item.current == null ? "Unavailable" : item.key === "attendancePercentage" ? `${item.current}%` : item.current}</td><td>{item.difference == null ? "—" : item.key === "attendancePercentage" ? `${item.difference > 0 ? "+" : ""}${item.difference} pp` : `${item.difference > 0 ? "+" : ""}${item.difference}`}</td><td>{item.percentageChange == null ? "—" : `${item.percentageChange > 0 ? "+" : ""}${item.percentageChange}%`}</td></tr>)}</tbody></table></div> : <p className="admin-empty-inline">Loading previous month…</p>}</section>
      <section className="admin-card"><div className="admin-card-header"><div><h2>Employee monthly totals</h2><p>{summaries.length} employees · ten employees per page · calculations follow the saved company calendar</p></div></div><div className="admin-table-wrap"><table className="admin-table"><thead><tr>{MONTHLY_ATTENDANCE_COLUMNS.map(column => <th key={column}>{column}</th>)}</tr></thead><tbody>{pageData.rows.map(item => <tr key={item.employeeId}><td><button type="button" className="admin-button admin-button--text admin-att-summary-employee-link" onClick={() => setSelectedEmployee(item)}>{item.employeeName} · {item.employeeId}</button></td><td>{item.department || "—"}</td><td>{showValue(item.totalWorkingDays)}</td><td>{item.presentDays}</td><td>{showValue(item.approvedLeaveDays)}</td><td>{item.absentDays}</td><td>{item.delayedEntries}</td><td>{item.lateEntryDeduction}</td><td>{showValue(item.permissionDays)}</td><td>{showValue(item.halfDays)}</td><td>{item.attendancePercentage == null ? "Unavailable" : `${item.attendancePercentage}%`}</td></tr>)}{!summaries.length && <tr><td colSpan={MONTHLY_ATTENDANCE_COLUMNS.length}>No employee totals for the selected filters.</td></tr>}</tbody></table></div><div className="admin-att-summary-pagination"><span>Page {pageData.page} of {pageData.pages}</span><button className="admin-button admin-button--secondary" type="button" disabled={pageData.page <= 1} onClick={() => setPage(value => Math.max(1, value - 1))}>Previous</button><button className="admin-button admin-button--secondary" type="button" disabled={pageData.page >= pageData.pages} onClick={() => setPage(value => Math.min(pageData.pages, value + 1))}>Next</button></div></section>
    </>}
    {selectedEmployee && <MonthlyEmployeeAttendanceDetails employee={selectedEmployee} month={month} rows={rowsForEmployee} onClose={() => setSelectedEmployee(null)} />}
  </>;
}

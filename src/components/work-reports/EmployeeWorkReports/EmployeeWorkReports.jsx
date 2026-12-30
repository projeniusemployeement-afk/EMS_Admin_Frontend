import { useEffect, useMemo, useState } from "react";
import PageHeader from "../../common/PageHeader/PageHeader.jsx";
import EmptyState from "../../common/EmptyState/EmptyState.jsx";
import { formatDate } from "../../../utils/dateUtils.js";
import { downloadReportPdf } from "../../../utils/reportExportBrowser.js";
import { createCsvBlob } from "../../../utils/csvExport.js";
import { downloadBlob } from "../../../utils/pdfExport.js";
import { groupWorkReports, paginateWorkReportEmployees, summarizeWorkReportEmployees } from "../../../utils/workReportsUtils.js";
import "./EmployeeWorkReports.css";

function WorkReportPagination({ page, pages, onPageChange }) {
  const count = Math.max(1, Number(pages) || 1), current = Math.min(count, Math.max(1, Number(page) || 1));
  const nums = count <= 6 ? Array.from({ length: count }, (_, i) => i + 1) : current <= 4 ? [1, 2, 3, 4, "end", count] : current >= count - 3 ? [1, "start", count - 3, count - 2, count - 1, count] : [1, "start", current - 1, current, current + 1, "end", count];
  return <nav className="work-report-pagination" aria-label="Employee work reports pagination"><span>Page {current} of {count}</span><div><button className="admin-button admin-button--secondary" type="button" disabled={current <= 1} onClick={() => onPageChange(current - 1)}>Previous</button>{nums.map((n, i) => typeof n === "string" ? <span className="admin-pagination-ellipsis" key={n}>{"…"}</span> : <button key={`${n}-${i}`} className={`admin-button ${n === current ? "admin-button--primary" : "admin-button--secondary"}`} type="button" aria-current={n === current ? "page" : undefined} onClick={() => onPageChange(n)}>{n}</button>)}<button className="admin-button admin-button--secondary" type="button" disabled={current >= count} onClick={() => onPageChange(current + 1)}>Next</button></div></nav>;
}

function indiaToday() {
  const parts = Object.fromEntries(new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata", year: "numeric", month: "2-digit", day: "2-digit" }).formatToParts(new Date()).map(part => [part.type, part.value]));
  return `${parts.year}-${parts.month}-${parts.day}`;
}

function formatTimestamp(value, timeZone) {
  if (!value) return "Not submitted";
  const date = new Date(value);
  return Number.isNaN(date.valueOf()) ? "Time unavailable" : new Intl.DateTimeFormat("en-IN", { dateStyle: "medium", timeStyle: "short", timeZone: timeZone || "Asia/Kolkata" }).format(date);
}

function preview(value) {
  const compact = String(value || "").replace(/\s+/g, " ").trim();
  return compact.length > 112 ? `${compact.slice(0, 109)}…` : compact || "No update submitted";
}

function StatusBadge({ status }) {
  const tone = status === "Submitted" ? "submitted" : status === "Late Submitted" ? "late" : "missing";
  return <span className={`work-report-status work-report-status--${tone}`}>{status}</span>;
}

export default function EmployeeWorkReports({ loadWorkReports, sendWorkSuggestion }) {
  const today = indiaToday();
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [department, setDepartment] = useState("");
  const [search, setSearch] = useState("");
  const [rows, setRows] = useState([]);
  const [employees, setEmployees] = useState([]);
  const [departments, setDepartments] = useState([]);
  const [timeZone, setTimeZone] = useState("Asia/Kolkata");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [drafts, setDrafts] = useState({});
  const [sending, setSending] = useState("");
  const [page, setPage] = useState(1);
  const [selectedDetail, setSelectedDetail] = useState(null);
  const [selectedSuggestionEmployee, setSelectedSuggestionEmployee] = useState(null);

  async function load(fromValue, toValue, searchValue, departmentValue) {
    setLoading(true);
    setError("");
    try {
      const query = { page: 1, limit: 100, ...(fromValue ? { from: fromValue } : {}), ...(toValue ? { to: toValue } : {}), ...(searchValue ? { search: searchValue } : {}), ...(departmentValue ? { department: departmentValue } : {}) };
      const result = await loadWorkReports(query);
      const reports = result?.data || [];
      for (let nextPage = 2; nextPage <= (result?.pagination?.pages || 1); nextPage += 1) {
        const next = await loadWorkReports({ ...query, page: nextPage });
        reports.push(...(next?.data || []));
      }
      setRows(reports);
      setEmployees(result?.employees || []);
      setDepartments(result?.departments || []);
      setTimeZone(result?.timeZone || "Asia/Kolkata");
      setFrom(current => current || result?.filters?.from || result?.filters?.date || "");
      setTo(current => current || result?.filters?.to || result?.filters?.date || "");
      return { rows: reports, employees: result?.employees || [], timeZone: result?.timeZone || "Asia/Kolkata" };
    } catch (loadError) {
      setError(loadError.message || "Daily staff updates could not be loaded.");
      setRows([]);
      setEmployees([]);
      return null;
    } finally { setLoading(false); }
  }

  useEffect(() => { load("", "", "", ""); }, []);
  useEffect(() => { function closeOnEscape(event) { if (event.key === "Escape") setSelectedDetail(null); } window.addEventListener("keydown", closeOnEscape); return () => window.removeEventListener("keydown", closeOnEscape); }, []);

  const employeeRows = useMemo(() => groupWorkReports(employees, rows), [employees, rows]);
  const summary = useMemo(() => summarizeWorkReportEmployees(employeeRows), [employeeRows]);
  const paginated = useMemo(() => paginateWorkReportEmployees(employeeRows, page), [employeeRows, page]);
  const periodHasToday = (!from || from <= today) && (!to || to >= today);

  async function applyFilters(event) {
    event.preventDefault();
    if (from && to && from > to) { setError("The start date must not be later than the end date."); return; }
    setPage(1);
    await load(from, to, search.trim(), department);
  }

  function exportRows(sourceRows, zone) { return sourceRows.map(row => [row.employeeName || "", row.employeeId || "", row.department || "", row.workDate || "", row.morningUpdate || "Not submitted", row.morningSubmissionStatus || "Not Submitted", formatTimestamp(row.morningSubmittedAt, zone), row.eveningUpdate || "Not submitted", row.eveningSubmissionStatus || "Not Submitted", formatTimestamp(row.eveningSubmittedAt, zone), (row.suggestions || []).map(item => `${item.adminName}: ${item.message}`).join("; ")]); }
  async function exportCsv() {
    const result = await load(from, to, search.trim(), department);
    if (!result) return;
    const blob = createCsvBlob({ headers: ["Employee", "Employee ID", "Department", "Report date", "Morning update", "Morning status", "Morning submitted", "Evening update", "Evening status", "Evening submitted", "Admin suggestions"], rows: exportRows(result.rows, result.timeZone), metadata: [["Period", `${from || "All dates"} to ${to || "All dates"}`], ["Department filter", department || "All departments"], ["Employee search", search.trim() || "None"]] });
    downloadBlob(blob, `employee-work-reports-${from || "all"}-to-${to || "all"}.csv`);
  }
  async function exportPdf() {
    const result = await load(from, to, search.trim(), department);
    if (!result) return;
    const columns = [
      { header: "Employee", weight: 1.2 }, { header: "Employee ID", weight: 0.8 }, { header: "Department", weight: 0.9 }, { header: "Report date", weight: 0.7 },
      { header: "Morning update", weight: 1.8 }, { header: "Morning status", weight: 0.8 }, { header: "Morning submitted", weight: 1.0 },
      { header: "Evening update", weight: 1.8 }, { header: "Evening status", weight: 0.8 }, { header: "Evening submitted", weight: 1.0 }, { header: "Admin suggestions", weight: 1.3 }
    ];
    const period = `${from || "All dates"} to ${to || "All dates"}`;
    await downloadReportPdf({ title: "Employee Work Reports", subtitle: `Period ${period} | Department: ${department || "All departments"}${search.trim() ? ` | Search: ${search.trim()}` : ""}`, columns, rows: exportRows(result.rows, result.timeZone) }, `employee-work-reports-${from || "all"}-to-${to || "all"}.pdf`);
  }

  async function submitSuggestion(event, employee) {
    event.preventDefault();
    const message = (drafts[employee.staffUserId] || "").trim();
    if (!message || !sendWorkSuggestion || !periodHasToday) return;
    setSending(employee.staffUserId);
    try {
      const suggestion = await sendWorkSuggestion(employee.staffUserId, today, message);
      setRows(current => {
        const existing = current.findIndex(item => item.staffUserId === employee.staffUserId && item.workDate === today);
        if (existing >= 0) return current.map((item, index) => index === existing ? { ...item, suggestions: [...(item.suggestions || []), suggestion] } : item);
        return [...current, { id: `suggestion-${employee.staffUserId}-${today}`, staffUserId: employee.staffUserId, employeeId: employee.employeeId, employeeName: employee.employeeName, department: employee.department, workDate: today, morningUpdate: "", eveningUpdate: "", suggestions: [suggestion] }];
      });
      setDrafts(current => ({ ...current, [employee.staffUserId]: "" }));
      setSelectedSuggestionEmployee(null);
    } catch {
      // The page-scoped toast reports the failed send.
    } finally { setSending(""); }
  }

  function updateCell(employee, type) {
    const latest = employee[type === "morning" ? "latestMorning" : "latestEvening"];
    const status = employee[type === "morning" ? "morningStatus" : "eveningStatus"];
    const count = employee[type === "morning" ? "morningReports" : "eveningReports"].length;
    return <div className="work-report-update-cell">
      <p className="work-report-preview" title={latest?.[`${type}Update`] || "No update submitted"}>{preview(latest?.[`${type}Update`])}</p>
      <div className="work-report-update-meta"><StatusBadge status={status} />{latest?.[`${type}SubmittedAt`] && <time dateTime={latest[`${type}SubmittedAt`]}>{formatTimestamp(latest[`${type}SubmittedAt`], timeZone)}</time>}</div>
      {count > 0 && <button className="work-report-details-link" type="button" onClick={() => setSelectedDetail({ employee, type })}>View details ({count})</button>}
    </div>;
  }

  return <>
    <PageHeader title="Employee Work Reports" description="Review morning and evening staff updates for a selected date range and department." actions={<div className="admin-work-report-export-actions"><button className="admin-button admin-button--secondary" type="button" onClick={exportCsv} disabled={loading || Boolean(error)}><svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M12 3v12m-5-5 5 5 5-5M4 17v4h16v-4"/><path d="M3 7h4M3 11h3M3 15h4"/></svg>Export CSV</button><button className="admin-button admin-button--primary" type="button" onClick={exportPdf} disabled={loading || Boolean(error)}><svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M6 3h9l4 4v14H6z"/><path d="M14 3v5h5M9 13h7M9 16h5"/></svg>Download PDF</button></div>} />
    {error && <div className="admin-alert" role="alert">{error}</div>}
    <div className="admin-metric-grid work-report-summary">
      <div className="admin-metric"><span className="admin-metric-label">Total employees</span><b className="admin-metric-value">{summary.total}</b><small className="admin-metric-note">Selected report scope</small></div>
      <div className="admin-metric"><span className="admin-metric-label">Morning updates pending</span><b className="admin-metric-value">{summary.morningPending}</b><small className="admin-metric-note">No morning update in this period</small></div>
      <div className="admin-metric"><span className="admin-metric-label">Evening updates pending</span><b className="admin-metric-value">{summary.eveningPending}</b><small className="admin-metric-note">No evening update in this period</small></div>
      <div className="admin-metric"><span className="admin-metric-label">Fully submitted</span><b className="admin-metric-value">{summary.fullySubmitted}</b><small className="admin-metric-note">At least one of each update in this period</small></div>
    </div>
    <section className="admin-card work-reports-list-card">
      <header className="admin-card-header"><div><h2>Staff updates</h2><p>{from && to ? `${formatDate(from)} – ${formatDate(to)}` : "Loading work date"} · {employeeRows.length} employee{employeeRows.length === 1 ? "" : "s"}</p></div></header>
      <form className="work-reports-filters" onSubmit={applyFilters}>
        <label>From date<input type="date" value={from} max={to || undefined} onChange={event => { setFrom(event.target.value); if (to && event.target.value > to) setTo(event.target.value); setPage(1); }} /></label>
        <label>To date<input type="date" value={to} min={from || undefined} onChange={event => { setTo(event.target.value); if (from && event.target.value < from) setFrom(event.target.value); setPage(1); }} /></label>
        <label>Department<select value={department} onChange={event => { setDepartment(event.target.value); setPage(1); }}><option value="">All departments</option>{departments.map(item => <option key={item} value={item}>{item}</option>)}</select></label>
        <label>Find employee<input value={search} onChange={event => { setSearch(event.target.value); setPage(1); }} placeholder="Employee name or ID" /></label>
        <button className="admin-button admin-button--primary" type="submit" disabled={loading || !from || !to}>{loading ? "Loading…" : "View updates"}</button>
      </form>
      <div className="work-report-period-note">For a multi-day range, pending means no update of that type was submitted on any date in the range; fully submitted means at least one morning and one evening update.</div>
      <div className="admin-card-body work-report-body">
        {loading ? <p role="status">Loading staff updates…</p> : paginated.items.length ? <div className="work-reports-table-wrap"><table className="admin-table work-reports-table"><thead><tr><th>Employee</th><th>Department</th><th>Latest report</th><th>Morning update</th><th>Evening update</th><th>Admin suggestions</th></tr></thead><tbody>{paginated.items.map(employee => {
          const suggestions = employee.reports.flatMap(report => (report.suggestions || []).map(item => ({ ...item, workDate: report.workDate }))).sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)));
          return <tr key={employee.staffUserId}><td data-label="Employee"><span className="admin-table-primary">{employee.employeeName}</span><span className="admin-table-secondary">{employee.employeeId}</span></td><td data-label="Department">{employee.department || "—"}</td><td data-label="Latest report">{employee.latestWorkDate ? formatDate(employee.latestWorkDate) : "No updates"}</td><td data-label="Morning update">{updateCell(employee, "morning")}</td><td data-label="Evening update">{updateCell(employee, "evening")}</td><td data-label="Admin suggestions" className="work-suggestion-cell">
            <div className="work-suggestion-history">{suggestions.slice(0, 2).map(item => <article key={item.id}><p>{item.message}</p><small>{item.adminName} · {formatDate(item.workDate)} · {formatTimestamp(item.createdAt, timeZone)}</small></article>)}</div>
            {periodHasToday ? <div className="work-suggestion-compose"><span className="work-suggestion-label">Guide next focus</span><button className="admin-button admin-button--secondary" type="button" onClick={() => setSelectedSuggestionEmployee(employee)}>Write suggestion</button></div> : <span className="work-report-missing">Suggestions can only be added for the current work date.</span>}
          </td></tr>;
        })}</tbody></table></div> : <EmptyState title="No employees match" description="No active employees match this date range, department, and search." />}
        {!loading && employeeRows.length > 0 && <WorkReportPagination page={paginated.page} pages={paginated.pageCount} onPageChange={setPage} />}
      </div>
    </section>
    {selectedDetail && <div className="work-report-modal-backdrop" onMouseDown={event => { if (event.target === event.currentTarget) setSelectedDetail(null); }}><section className="work-report-details-modal" role="dialog" aria-modal="true" aria-labelledby="work-report-details-title"><header><div><h2 id="work-report-details-title">{selectedDetail.type === "morning" ? "Morning updates" : "Evening updates"}</h2><p>{selectedDetail.employee.employeeName} · {selectedDetail.employee.employeeId}</p></div><button className="admin-button admin-button--secondary" type="button" onClick={() => setSelectedDetail(null)} aria-label="Close update details">Close</button></header><div className="work-report-detail-list">{selectedDetail.employee[`${selectedDetail.type}Reports`].map(report => <article key={report.id}><div className="work-report-detail-meta"><b>{formatDate(report.workDate)}</b><StatusBadge status={report[`${selectedDetail.type}SubmissionStatus`] || "Submitted"} /><span>{formatTimestamp(report[`${selectedDetail.type}SubmittedAt`], timeZone)}</span></div><p>{report[`${selectedDetail.type}Update`]}</p></article>)}</div></section></div>}
    {selectedSuggestionEmployee && <div className="work-report-modal-backdrop" onMouseDown={event => { if (event.target === event.currentTarget && !sending) setSelectedSuggestionEmployee(null); }}><section className="work-report-details-modal work-report-suggestion-modal" role="dialog" aria-modal="true" aria-labelledby="work-suggestion-title"><header><div><h2 id="work-suggestion-title">Write suggestion</h2><p>{selectedSuggestionEmployee.employeeName} · {selectedSuggestionEmployee.employeeId}</p></div><button className="admin-button admin-button--secondary" type="button" disabled={Boolean(sending)} onClick={() => setSelectedSuggestionEmployee(null)}>Cancel</button></header><form onSubmit={event => submitSuggestion(event, selectedSuggestionEmployee)}><label htmlFor="work-suggestion-message">Suggestion</label><textarea id="work-suggestion-message" autoFocus maxLength={5000} rows={8} value={drafts[selectedSuggestionEmployee.staffUserId] || ""} onChange={event => setDrafts(current => ({ ...current, [selectedSuggestionEmployee.staffUserId]: event.target.value }))} placeholder="Write a clear work suggestion…" required /><div className="admin-form-actions"><button type="button" className="admin-button admin-button--secondary" disabled={Boolean(sending)} onClick={() => setSelectedSuggestionEmployee(null)}>Cancel</button><button className="admin-button admin-button--primary" type="submit" disabled={!drafts[selectedSuggestionEmployee.staffUserId]?.trim() || Boolean(sending) || !sendWorkSuggestion}>{sending === selectedSuggestionEmployee.staffUserId ? "Sending…" : "Send suggestion"}</button></div></form></section></div>}
  </>;
}

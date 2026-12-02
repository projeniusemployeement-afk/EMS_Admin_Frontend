import { useEffect, useState } from "react";
import PageHeader from "../../common/PageHeader/PageHeader.jsx";
import EmptyState from "../../common/EmptyState/EmptyState.jsx";
import { formatDate } from "../../../utils/dateUtils.js";
import { downloadReportPdf } from "../../../utils/reportExportBrowser.js";
import { createCsvBlob } from "../../../utils/csvExport.js";
import { downloadBlob } from "../../../utils/pdfExport.js";
import "./EmployeeWorkReports.css";

function indiaToday() {
  const parts = Object.fromEntries(new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata", year: "numeric", month: "2-digit", day: "2-digit" }).formatToParts(new Date()).map(part => [part.type, part.value]));
  return `${parts.year}-${parts.month}-${parts.day}`;
}

function formatTimestamp(value, timeZone) {
  if (!value) return "Not submitted";
  return new Intl.DateTimeFormat("en-IN", { dateStyle: "medium", timeStyle: "short", timeZone: timeZone || "Asia/Kolkata" }).format(new Date(value));
}

export default function EmployeeWorkReports({ loadWorkReports, sendWorkSuggestion }) {
  const today = indiaToday();
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [employeeId, setEmployeeId] = useState("");
  const [search, setSearch] = useState("");
  const [rows, setRows] = useState([]);
  const [timeZone, setTimeZone] = useState("Asia/Kolkata");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [drafts, setDrafts] = useState({});
  const [sending, setSending] = useState("");
  const [suggestionFeedback, setSuggestionFeedback] = useState({});

  async function load(fromValue, toValue, searchValue, selectedEmployeeId) {
    setLoading(true);
    setError("");
    try {
      const query = { page: 1, limit: 100, ...(fromValue ? { from: fromValue } : {}), ...(toValue ? { to: toValue } : {}), ...(searchValue ? { search: searchValue } : {}), ...(selectedEmployeeId ? { employeeId: selectedEmployeeId } : {}) };
      const result = await loadWorkReports(query);
      const rows = result?.data || [];
      for (let page = 2; page <= (result?.pagination?.pages || 1); page += 1) {
        const next = await loadWorkReports({ ...query, page });
        rows.push(...(next?.data || []));
      }
      setRows(rows);
      setTimeZone(result?.timeZone || "Asia/Kolkata");
      setFrom(current => current || result?.filters?.from || result?.filters?.date || "");
      setTo(current => current || result?.filters?.to || result?.filters?.date || "");
      return { rows, timeZone: result?.timeZone || "Asia/Kolkata" };
    } catch (loadError) {
      setError(loadError.message || "Daily staff updates could not be loaded.");
      setRows([]);
      return null;
    } finally { setLoading(false); }
  }

  useEffect(() => { load("", "", "", ""); }, []);

  function applyFilters(event) {
    event.preventDefault();
    load(from, to, search.trim(), employeeId);
  }

  function exportRows(sourceRows, zone) { return sourceRows.map(row => [row.employeeName || "", row.employeeId || "", row.department || "", row.designation || "", row.workDate || "", row.morningUpdate || "Not submitted", formatTimestamp(row.morningSubmittedAt, zone), row.eveningUpdate || "Not submitted", formatTimestamp(row.eveningSubmittedAt, zone), (row.suggestions || []).map(item => `${item.adminName}: ${item.message}`).join("; ")]); }
  async function exportCsv() {
    const result = await load(from, to, search.trim(), employeeId);
    if (!result) return;
    const selectedEmployee = result.rows.find(row => row.staffUserId === employeeId);
    const employeeFilterLabel = selectedEmployee ? `${selectedEmployee.employeeName} (${selectedEmployee.employeeId})` : "All employees";
    const blob = createCsvBlob({ headers: ["Employee", "Employee ID", "Department", "Designation", "Report date", "Morning update", "Morning submitted", "Evening update", "Evening submitted", "Admin suggestions"], rows: exportRows(result.rows, result.timeZone), metadata: [["Period", `${from || "All dates"} to ${to || "All dates"}`], ["Employee filter", employeeFilterLabel], ["Search", search.trim() || "None"]] });
    downloadBlob(blob, `employee-work-reports-${from || "all"}-to-${to || "all"}.csv`);
  }
  async function exportPdf() {
    const result = await load(from, to, search.trim(), employeeId);
    if (!result) return;
    const selectedEmployee = result.rows.find(row => row.staffUserId === employeeId);
    const employeeFilterLabel = selectedEmployee ? `${selectedEmployee.employeeName} (${selectedEmployee.employeeId})` : "All employees";
    const columns = [
      { header: "Employee", weight: 1.2 }, { header: "Employee ID", weight: 0.8 }, { header: "Department", weight: 0.9 }, { header: "Designation", weight: 0.9 },
      { header: "Report date", weight: 0.7 }, { header: "Morning work update", weight: 1.8 }, { header: "Morning submitted", weight: 0.95 },
      { header: "Evening work update", weight: 1.8 }, { header: "Evening submitted", weight: 0.95 }, { header: "Admin suggestions", weight: 1.4 }
    ];
    const period = `${from || "All dates"} to ${to || "All dates"}`;
    await downloadReportPdf({ title: "Employee Work Reports", subtitle: `Period ${period} | Employee: ${employeeFilterLabel}${search.trim() ? ` | Search: ${search.trim()}` : ""}`, columns, rows: exportRows(result.rows, result.timeZone) }, `employee-work-reports-${from || "all"}-to-${to || "all"}.pdf`);
  }

  async function submitSuggestion(event, row) {
    event.preventDefault();
    const message = (drafts[row.staffUserId] || "").trim();
    if (!message || !sendWorkSuggestion) return;
    setSending(row.staffUserId);
    setSuggestionFeedback(current => ({ ...current, [row.staffUserId]: null }));
    try {
      const suggestion = await sendWorkSuggestion(row.staffUserId, row.workDate, message);
      setRows(current => current.map(item => item.staffUserId === row.staffUserId ? { ...item, suggestions: [...(item.suggestions || []), suggestion] } : item));
      setDrafts(current => ({ ...current, [row.staffUserId]: "" }));
      setSuggestionFeedback(current => ({ ...current, [row.staffUserId]: { ok: true, text: suggestion.notified === false ? "Suggestion saved, but the staff notification could not be created." : "Suggestion sent and staff member notified." } }));
    } catch (sendError) {
      setSuggestionFeedback(current => ({ ...current, [row.staffUserId]: { ok: false, text: sendError.message || "Suggestion could not be sent." } }));
    } finally { setSending(""); }
  }

  return <>
    <PageHeader title="Employee Work Reports" description="View morning and evening updates from staff for a selected date or date range." actions={<div className="admin-report-downloads"><button className="admin-button admin-button--secondary" type="button" onClick={exportCsv} disabled={loading || Boolean(error)}>Download CSV</button><button className="admin-button admin-button--primary" type="button" onClick={exportPdf} disabled={loading || Boolean(error)}>Download PDF</button></div>} />
    {error && <div className="admin-alert" role="alert">{error}</div>}
    <section className="admin-card work-reports-list-card">
      <header className="admin-card-header"><div><h2>Staff updates</h2><p>{from && to ? `${formatDate(from)} – ${formatDate(to)}` : "Loading work date"} · {rows.length} report{rows.length === 1 ? "" : "s"}</p></div></header>
      <form className="work-reports-filters" onSubmit={applyFilters}>
        <label>From<input type="date" value={from} max={to || undefined} onChange={event => { setFrom(event.target.value); if (to && event.target.value > to) setTo(event.target.value); }} /></label>
        <label>To<input type="date" value={to} min={from || undefined} onChange={event => { setTo(event.target.value); if (from && event.target.value < from) setFrom(event.target.value); }} /></label>
        <label>Employee<select value={employeeId} onChange={event => setEmployeeId(event.target.value)}><option value="">All employees</option>{[...new Map(rows.map(row => [row.employeeId, row])).values()].map(row => <option key={row.employeeId} value={row.staffUserId}>{row.employeeName} · {row.employeeId}</option>)}</select></label>
        <label>Find employee<input value={search} onChange={event => setSearch(event.target.value)} placeholder="Name, ID, or department" /></label>
        <button className="admin-button admin-button--primary" type="submit" disabled={loading || !from || !to}>{loading ? "Loading…" : "View updates"}</button>
      </form>
      <div className="admin-card-body">
        {loading ? <p role="status">Loading staff updates…</p> : rows.length ? <div className="admin-table-wrap work-reports-table-wrap"><table className="admin-table"><thead><tr><th>Employee</th><th>Department</th><th>Morning Update</th><th>Morning submitted</th><th>Evening Update</th><th>Evening submitted</th><th>Admin Work Suggestion</th></tr></thead><tbody>{rows.map(row => <tr key={row.id}><td><span className="admin-table-primary">{row.employeeName}</span><span className="admin-table-secondary">{row.employeeId}</span></td><td>{row.department || "—"}</td><td className="work-report-message-cell">{row.morningUpdate || <span className="work-report-missing">Not submitted</span>}</td><td>{formatTimestamp(row.morningSubmittedAt, timeZone)}</td><td className="work-report-message-cell">{row.eveningUpdate || <span className="work-report-missing">Not submitted</span>}</td><td>{formatTimestamp(row.eveningSubmittedAt, timeZone)}</td><td className="work-suggestion-cell">
          <div className="work-suggestion-history">{(row.suggestions || []).map(suggestion => <article key={suggestion.id}><p>{suggestion.message}</p><small>{suggestion.adminName} · {formatTimestamp(suggestion.createdAt, timeZone)}</small></article>)}</div>
          {row.workDate < today ? <span className="work-report-missing">Suggestions cannot be added to past reports.</span> : <form onSubmit={event => submitSuggestion(event, row)}><label className="work-suggestion-label" htmlFor={`suggestion-${row.staffUserId}`}>Guide this staff member’s next focus</label><textarea id={`suggestion-${row.staffUserId}`} maxLength={5000} value={drafts[row.staffUserId] || ""} onChange={event => setDrafts(current => ({ ...current, [row.staffUserId]: event.target.value }))} placeholder="Write a clear work suggestion…" /><button className="admin-button admin-button--primary" type="submit" disabled={!drafts[row.staffUserId]?.trim() || Boolean(sending) || !sendWorkSuggestion}>{sending === row.staffUserId ? "Sending…" : "Send Suggestion"}</button>{suggestionFeedback[row.staffUserId] && <p className={`work-suggestion-feedback${suggestionFeedback[row.staffUserId].ok ? " is-success" : " is-error"}`} role={suggestionFeedback[row.staffUserId].ok ? "status" : "alert"}>{suggestionFeedback[row.staffUserId].text}</p>}</form>}
        </td></tr>)}</tbody></table></div> : <EmptyState title="No staff updates" description="No active staff accounts match this date and search." />}
      </div>
    </section>
  </>;
}

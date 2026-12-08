import { useEffect, useMemo, useState } from "react";
import PageHeader from "../components/common/PageHeader/PageHeader.jsx";
import { attendanceStatus, filterAttendanceRecords, summarizeAttendance, validateAttendanceRecords } from "../utils/attendanceUtils.js";
import { formatDateDMY, toDateKey, toMonthKey } from "../utils/dateUtils.js";
import { formatTime12Hour } from "../utils/timeFormat.js";
import { createCsvBlob } from "../utils/csvExport.js";
import { downloadBlob } from "../utils/pdfExport.js";
import { downloadReportPdf } from "../utils/reportExportBrowser.js";
import StatusBadge from "../components/common/StatusBadge/StatusBadge.jsx";
import EmptyState from "../components/common/EmptyState/EmptyState.jsx";
import SearchBar from "../components/common/SearchBar/SearchBar.jsx";
import AttendancePhotoPreview from "../components/attendance/AttendancePhotoPreview/AttendancePhotoPreview.jsx";
import AttendanceCorrection from "../components/attendance/AttendanceCorrection/AttendanceCorrection.jsx";
import AttendanceRecordDetails from "../components/attendance/AttendanceRecordDetails/AttendanceRecordDetails.jsx";
import AttendanceAuditDetails from "../components/attendance/AttendanceAuditDetails/AttendanceAuditDetails.jsx";
import DateDmyInput from "../components/attendance/DateDmyInput/DateDmyInput.jsx";
import { adminApi } from "../services/api.js";
import "../components/attendance/AttendanceSummary/AttendanceSummary.css";
import "./AttendancePage.css";
const normalizeRangeAttendance = item => {
  const coordinates = typeof item.location === "string" ? item.location : "";
  const location = item.location && typeof item.location === "object" ? item.location : {};
  const hasCoordinates = typeof location.latitude === "number" && typeof location.longitude === "number";
  const coordinateText = hasCoordinates ? `${location.latitude}, ${location.longitude}` : coordinates.match(/^\s*(-?\d+(?:\.\d+)?)\s*,\s*(-?\d+(?:\.\d+)?)\s*$/)?.slice(1).join(", ") || "";
  const address = typeof item.locationAddress === "string" ? item.locationAddress.trim() : typeof location.address === "string" ? location.address.trim() : coordinateText ? "" : coordinates.trim();
  return {
    ...item,
    employeeId: item.employeeId?.toUpperCase(),
    checkIn: item.checkIn || item.checkin,
    checkOut: item.checkOut || item.checkout,
    location: address || coordinateText,
    locationAddress: address,
    locationCoordinates: coordinateText,
    gpsLocation: hasCoordinates ? location : null,
    gpsVerified: Boolean(hasCoordinates && location.accuracyMeters <= 10000),
    incompleteCheckout: Boolean(item.incompleteCheckout ?? (item.checkInAt && !item.checkOutAt)),
    workingHours: item.workingHours || (item.incompleteCheckout || item.checkInAt && !item.checkOutAt ? "Pending" : ""),
    source: item.source || (item.checkInAt ? "employee_gps" : ""),
    adminEdited: Boolean(item.adminEdited || item.adminEditedAt || item.source === "admin_manual")
  };
};
const auditFieldLabel = field => ({ checkIn: "Check-in time", checkOut: "Check-out time", checkInAt: "Check-in timestamp", checkOutAt: "Check-out timestamp", date: "Attendance date", workDate: "Attendance date", status: "Attendance status", location: "Location", address: "Location address", source: "Attendance source" })[field] || "Other attendance field";
const formatDateTimeDMY = value => { const date = value instanceof Date ? value : new Date(value); return Number.isFinite(date.valueOf()) ? `${formatDateDMY(date)} ${date.toLocaleTimeString("en-US", { hour: "2-digit", minute: "2-digit", hour12: true })}` : "Not available"; };
const auditChangeSummary = (item, fields) => fields.filter(field => !(field === "checkInAt" && fields.includes("checkIn")) && !(field === "checkOutAt" && fields.includes("checkOut")) && !(field === "location" && fields.includes("address"))).map(field => {
  const previous = item.previousValues?.[field]; const updated = item.updatedValues?.[field];
  if (field === "checkIn" || field === "checkOut") return `${field === "checkIn" ? "Check-in" : "Check-out"}: ${formatTime12Hour(previous) || "Not available"} → ${formatTime12Hour(updated) || "Not available"}`;
  if (field === "status") return `Status: ${previous ?? "Not available"} → ${updated ?? "Not available"}`;
  if (field === "address" || field === "location") return `${field === "address" ? "Address" : "Location"}: Updated`;
  if (["checkInAt", "checkOutAt"].includes(field)) return "Timestamp: Updated";
  return `${auditFieldLabel(field)}: Updated`;
});
export default function AttendancePage({ employees = [] }) {
  const query = new URLSearchParams(window.location.search);
  const [range, setRange] = useState(() => {
    const now = new Date();
    return { from: `${toMonthKey(now)}-01`, to: toDateKey(new Date(now.getFullYear(), now.getMonth() + 1, 0)) };
  });
  const [rangeAttendance, setRangeAttendance] = useState([]);
  const [rangeLoading, setRangeLoading] = useState(true);
  const [rangeLoaded, setRangeLoaded] = useState(false);
  const [rangeError, setRangeError] = useState("");
  const [department, setDepartment] = useState("All departments");
  const [status, setStatus] = useState(() => query.get("status") || "All statuses");
  const checkoutFilter = query.get("checkout") || "";
  const onTimeFilter = query.get("ontime") === "true";
  const [search, setSearch] = useState("");
  const [attendancePage, setAttendancePage] = useState(1);
  const pageSize = 10;
  const [auditOpen, setAuditOpen] = useState(false);
  const [auditItems, setAuditItems] = useState([]);
  const [auditPage, setAuditPage] = useState(1);
  const [auditPages, setAuditPages] = useState(1);
  const [auditTotal, setAuditTotal] = useState(0);
  const [auditHistorySince, setAuditHistorySince] = useState(null);
  const [auditDetail, setAuditDetail] = useState(null);
  const [auditLoading, setAuditLoading] = useState(false);
  const [auditError, setAuditError] = useState("");
  const [auditFilters, setAuditFilters] = useState({ employeeSearch: "", adminSearch: "", from: "", to: "", action: "" });
  const [photoRecord, setPhotoRecord] = useState(null);
  const [detailRecord, setDetailRecord] = useState(null);
  const [editingRecord, setEditingRecord] = useState(null);
  const [creatingManual, setCreatingManual] = useState(false);
  const [correctionRequests, setCorrectionRequests] = useState([]);
  const [requestDecision, setRequestDecision] = useState({});
  useEffect(() => {
    let active = true;
    let requestPending = false;
    let loaded = false;
    const params = new URLSearchParams({ from: range.from, to: range.to });
    setRangeLoading(true);
    setRangeLoaded(false);
    const loadRange = async () => {
      if (!active || requestPending || (loaded && document.visibilityState === "hidden")) return;
      requestPending = true;
      setRangeError("");
      try {
        const records = await adminApi.getAll(`/attendance/organization?${params}`, 100);
        if (!active) return;
        const nextAttendance = records.map(normalizeRangeAttendance);
        setRangeAttendance(current => JSON.stringify(current) === JSON.stringify(nextAttendance) ? current : nextAttendance);
        loaded = true;
        setRangeLoaded(true);
      } catch (error) {
        if (active) setRangeError(error.message || "Attendance records could not be loaded.");
      } finally {
        requestPending = false;
        if (active) setRangeLoading(false);
      }
    };
    loadRange();
    const timer = window.setInterval(loadRange, 5 * 60 * 1000);
    return () => { active = false; window.clearInterval(timer); };
  }, [range.from, range.to]);
  useEffect(() => { let active = true; adminApi.request("/attendance/correction-requests?status=Pending").then(items => active && setCorrectionRequests(Array.isArray(items) ? items : [])).catch(() => active && setCorrectionRequests([])); return () => { active = false; }; }, []);
  const valid = useMemo(() => validateAttendanceRecords(rangeAttendance), [rangeAttendance]);
  const filtered = filterAttendanceRecords(valid, { employees, department, status, search, checkout: checkoutFilter, onTime: onTimeFilter });
  const pageCount = Math.max(1, Math.ceil(filtered.length / pageSize));
  const safePage = Math.min(attendancePage, pageCount);
  const pageRows = filtered.slice((safePage - 1) * pageSize, safePage * pageSize);
  
  
  useEffect(() => { setAttendancePage(1); }, [range.from, range.to, department, status, search, checkoutFilter, onTimeFilter]);
  useEffect(() => { if (safePage !== attendancePage) setAttendancePage(safePage); }, [safePage, attendancePage]);
  const loadAudit = async (page = auditPage, filters = auditFilters) => {
    setAuditLoading(true); setAuditError("");
    try {
      const result = await adminApi.getAttendanceAuditHistory({ ...filters, page: String(page), limit: "10" });
      setAuditItems(result?.data || []); setAuditPages(result?.pagination?.pages || 1); setAuditTotal(result?.pagination?.total || 0); setAuditHistorySince(result?.historySince || null);
    } catch (error) { setAuditError(error.message || "Attendance audit history could not be loaded."); }
    finally { setAuditLoading(false); }
  };
  useEffect(() => { if (auditOpen) loadAudit(auditPage, auditFilters); }, [auditOpen, auditPage, auditFilters]);
  const employeeFor = item => employees.find(employee => employee.id === item.employeeId);
  const exportRows = filtered.map(item => {
    const person = employeeFor(item);
    const itemStatus = item.status || attendanceStatus(item.checkIn);
    const arrival = ["Present", "Grace Time", "Delayed"].includes(itemStatus) ? itemStatus : "N/A";
    return [
      item.employeeId,
      person?.name ?? item.employeeName ?? "Employee profile unavailable",
      person?.department ?? item.department ?? "Unassigned",
      formatDateDMY(item.date),
      formatTime12Hour(item.checkIn) || "—",
      formatTime12Hour(item.checkOut) || (item.incompleteCheckout ? "Pending" : "—"),
      itemStatus,
      item.workingHours || (item.incompleteCheckout ? "Pending" : "—"),
      arrival,
      item.locationAddress || item.location || "—",
      item.incompleteCheckout ? "Pending" : "Complete"
    ];
  });
  const exportHeaders = ["Employee ID", "Employee Name", "Department", "Date", "Check-in Time", "Check-out Time", "Attendance Status", "Working Hours", "Arrival Classification", "Location", "Checkout Status"];
  function attendanceExportMetadata() {
    return [["Date range", `${formatDateDMY(range.from)} to ${formatDateDMY(range.to)}`], ["Department", department], ["Status", status], ["Search", search || "All employees"], ["Records", filtered.length], ["Generated", formatDateTimeDMY(new Date())]];
  }
  function exportCsv() {
    if (!exportRows.length) { setRangeError("There are no attendance records matching the selected filters to export."); return; }
    downloadBlob(createCsvBlob({ headers: exportHeaders, rows: exportRows, metadata: attendanceExportMetadata() }), `Attendance_Report_${toDateKey()}.csv`);
  }
  async function exportPdf() {
    if (!exportRows.length) { setRangeError("There are no attendance records matching the selected filters to export."); return; }
    setRangeError("");
    try {
      await downloadReportPdf({ title: "Attendance Report", subtitle: `Date range ${formatDateDMY(range.from)} to ${formatDateDMY(range.to)} | Department: ${department} | Status: ${status} | Search: ${search || "All employees"}`, columns: exportHeaders.map((header, index) => ({ header, weight: [1.05, 1.45, 1.4, 1, 1, 1, 1.05, 1, 1.2, 1.6, 1][index] })), rows: exportRows, summary: [["Matching records", filtered.length], ["Date range", `${formatDateDMY(range.from)} to ${formatDateDMY(range.to)}`], ["Department", department], ["Status", status], ["Generated", formatDateTimeDMY(new Date())]] }, `Attendance_Report_${toDateKey()}.pdf`);
    } catch (error) { setRangeError(error.message || "The attendance PDF could not be generated."); }
  }
  async function exportAuditPdf() {
    setAuditError("");
    try {
      const asOf = new Date().toISOString();
      const first = await adminApi.getAttendanceAuditHistory({ ...auditFilters, asOf, page: "1", limit: "100" });
      const entries = [...(first?.data || [])];
      for (let page = 2; page <= (first?.pagination?.pages || 1); page += 1) {
        const next = await adminApi.getAttendanceAuditHistory({ ...auditFilters, asOf, page: String(page), limit: "100" });
        entries.push(...(next?.data || []));
      }
      if (!entries.length) { setAuditError("There are no recorded attendance changes matching these filters to export."); return; }
      const formatValue = (value, field) => {
        if (value == null || value === "") return "Not recorded";
        if (field === "checkIn" || field === "checkOut") return formatTime12Hour(value) || "Not recorded";
        if (field === "date" || field === "workDate") return formatDateDMY(value);
        if (field === "checkInAt" || field === "checkOutAt") { const date = new Date(value); return Number.isFinite(date.valueOf()) ? `${formatDateDMY(date)} ${date.toLocaleTimeString("en-US", { hour: "2-digit", minute: "2-digit", second: "2-digit", hour12: true })}` : "Not recorded"; }
        if (field === "address" || field === "location") return typeof value === "object" ? value.address || "Location updated" : String(value);
        return typeof value === "object" ? "Updated" : String(value);
      };
      const fields = item => item.changedFields?.length ? item.changedFields : Object.keys(item.previousValues || {}).filter(field => JSON.stringify(item.previousValues?.[field]) !== JSON.stringify(item.updatedValues?.[field]));
      const rows = entries.flatMap(item => fields(item).map(field => [item.employeeId, item.employeeName || "Name unavailable", formatDateDMY(item.workDate || item.previousValues?.date), item.adminEmployeeId || item.adminId, item.adminName || "Name unavailable", item.adminRole || "Role unavailable", `${item.action === "manual_created" ? "Admin manually marked attendance" : "Attendance correction"}: ${auditFieldLabel(field)} changed`, auditFieldLabel(field), formatValue(item.previousValues?.[field], field), formatValue(item.updatedValues?.[field], field), item.modifiedAt ? formatDateDMY(item.modifiedAt) : "Not recorded", item.modifiedAt ? new Date(item.modifiedAt).toLocaleTimeString("en-US", { hour: "2-digit", minute: "2-digit", hour12: true }) : "Not recorded", item.reason || "No reason recorded"]));
      const subtitle = `Employee search: ${auditFilters.employeeSearch || "All"}; Admin search: ${auditFilters.adminSearch || "All"}; Attendance date: ${auditFilters.from ? formatDateDMY(auditFilters.from) : "Any"} to ${auditFilters.to ? formatDateDMY(auditFilters.to) : "Any"}; Action: ${auditFilters.action || "All"}. History available since ${first.historySince ? formatDateDMY(first.historySince) : "no recorded history"}.`;
      await downloadReportPdf({ title: "Attendance Audit History", subtitle, columns: ["Employee ID", "Employee Name", "Attendance Date", "Admin ID", "Admin Name", "Admin Role", "Action Performed", "Field Changed", "Previous Value", "New Value", "Modified Date", "Modified Time", "Reason"].map((header, index) => ({ header, weight: [0.9, 1.2, 0.9, 0.9, 1.1, 0.8, 1, 0.9, 1.2, 1.2, 0.9, 0.9, 1.2][index] })), rows, summary: [["Matching audit entries", entries.length], ["History available since", first.historySince ? formatDateTimeDMY(first.historySince) : "No recorded history"], ["Generated", formatDateTimeDMY(new Date())]] }, `Attendance_Audit_History_${toDateKey()}.pdf`);
    } catch (error) { setAuditError(error.message || "The attendance audit PDF could not be generated."); }
  }
  const summary = summarizeAttendance(filtered);
  const auditFirstRecord = auditTotal ? (auditPage - 1) * 10 + 1 : 0;
  const auditLastRecord = Math.min(auditPage * 10, auditTotal);
  const auditStartPage = Math.max(2, Math.min(auditPage - 1, auditPages - 3));
  const auditEndPage = Math.min(auditPages - 1, auditStartPage + 2);
  const auditPageTokens = auditPages <= 7 ? Array.from({ length: auditPages }, (_, index) => index + 1) : [1, ...(auditStartPage > 2 ? ["ellipsis-left"] : []), ...Array.from({ length: auditEndPage - auditStartPage + 1 }, (_, index) => auditStartPage + index), ...(auditEndPage < auditPages - 1 ? ["ellipsis-right"] : []), auditPages];
  async function saveAttendanceCorrection(body) {
    try {
      if (creatingManual) {
        const saved = normalizeRangeAttendance(await adminApi.createManualAttendanceCorrection(body));
        setRange(current => ({ from: current.from > body.date ? body.date : current.from, to: current.to < body.date ? body.date : current.to }));
        setRangeAttendance(current => [...current.filter(item => !(item.employeeId === saved.employeeId && item.date === saved.date)), saved]);
        setCreatingManual(false);
        return true;
      }
      const saved = await adminApi.correctAttendance(editingRecord.id, body);
      const next = normalizeRangeAttendance(saved);
      setRangeAttendance(current => current.map(item => item.id === next.id ? next : item));
      setEditingRecord(null);
      return true;
    } catch (error) { setRangeError(error.message || "Attendance correction failed."); throw error; }
  }
  async function decideCorrectionRequest(item, status) {
    const reason = requestDecision[item.id] || "";
    if (status === "Rejected" && !reason.trim()) return setRangeError("A rejection reason is required.");
    try {
      await adminApi.reviewAttendanceCorrectionRequest(item.id, { status, reason });
      setCorrectionRequests(current => current.filter(request => request.id !== item.id));
      const refreshed = await adminApi.getAll(`/attendance/organization?from=${range.from}&to=${range.to}`);
      setRangeAttendance(refreshed.map(normalizeRangeAttendance));
      setRangeError("");
    } catch (error) { setRangeError(error.message || "Correction request could not be reviewed."); }
  }
  return <>
  <PageHeader title="Attendance" description="Review daily check-in, checkout and arrival classifications." actions={<div className="admin-attendance-export-actions"><button className="admin-button admin-button--secondary" type="button" onClick={exportCsv} disabled={rangeLoading || !rangeLoaded || !filtered.length}><svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M12 3v12m-5-5 5 5 5-5M4 17v4h16v-4"/><path d="M3 7h4M3 11h3M3 15h4"/></svg>Export CSV</button><button className="admin-button admin-button--primary" type="button" onClick={exportPdf} disabled={rangeLoading || !rangeLoaded || !filtered.length}><svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M6 3h9l4 4v14H6z"/><path d="M14 3v5h5M9 13h7M9 16h5"/><path d="M3 7v14"/></svg>Download PDF</button></div>} />
      {correctionRequests.length > 0 && <div className="admin-card admin-attendance-correction-requests"><div className="admin-card-header"><div><h2>Pending attendance corrections</h2><p>Review requests submitted by Staff.</p></div></div><div className="admin-card-body">{correctionRequests.map(item => <article key={item.id}><div><b>{item.employeeName} · {item.employeeId}</b><span>{formatDateDMY(item.workDate)}</span></div><p>{Object.entries(item.requestedValues || {}).map(([field,value]) => `${field === "checkIn" ? "Check-in" : "Check-out"}: ${formatTime12Hour(value) || value}`).join(" · ")}</p><p>{item.reason}</p><label className="admin-field">Decision reason<input value={requestDecision[item.id] || ""} onChange={event => setRequestDecision(current => ({ ...current, [item.id]: event.target.value }))} placeholder="Required if rejecting" /></label><div className="admin-form-actions"><button className="admin-button admin-button--secondary" type="button" onClick={() => decideCorrectionRequest(item,"Rejected")}>Reject</button><button className="admin-button admin-button--primary" type="button" onClick={() => decideCorrectionRequest(item,"Approved")}>Approve</button></div></article>)}</div></div>}
  <div className="admin-metric-grid admin-attendance-metrics">
    <div className="admin-metric">
      <span className="admin-metric-label">Attendance Records</span>
      <b className="admin-metric-value">{summary.total}</b>
      <small className="admin-metric-note">For the selected date range</small>
    </div>
    <div className="admin-metric">
      <span className="admin-metric-label">Present</span>
      <b className="admin-metric-value">{summary.present}</b>
      <small className="admin-metric-note">Valid check-ins including grace and delayed</small>
    </div>
    <div className="admin-metric">
      <span className="admin-metric-label">Grace time</span>
      <b className="admin-metric-value">{summary.grace}</b>
      <small className="admin-metric-note">10:30–10:35 AM inclusive</small>
    </div>
    <div className="admin-metric">
      <span className="admin-metric-label">Delayed</span>
      <b className="admin-metric-value">{summary.delayed}</b>
      <small className="admin-metric-note">Delayed check-ins in the selected range</small>
    </div>
    <div className="admin-metric"><span className="admin-metric-label">Absent</span><b className="admin-metric-value">{summary.absent}</b><small className="admin-metric-note">No valid check-in</small></div>
    <div className="admin-metric"><span className="admin-metric-label">Leave</span><b className="admin-metric-value">{summary.leave}</b><small className="admin-metric-note">Approved leave records</small></div>
    <div className="admin-metric"><span className="admin-metric-label">Permission</span><b className="admin-metric-value">{summary.permission}</b><small className="admin-metric-note">No early-departure approval workflow is configured</small></div>
    <div className="admin-metric"><span className="admin-metric-label">Missing Check-out</span><b className="admin-metric-value">{summary.missingCheckout}</b><small className="admin-metric-note">Checked in, check-out pending</small></div>
  </div>
  <div className="admin-card">
    <div className="admin-card-header">
      <div>
        <h2>Attendance records</h2>
        <p>Review recorded check-ins and administrator corrections.</p>
      </div>
      <button type="button" className="admin-button admin-button--primary" onClick={() => setCreatingManual(true)}>Manually mark present</button>
    </div>
    <div className="admin-card-body">
      <div className="admin-toolbar admin-attendance-toolbar">
        <label className="admin-field">From Date<DateDmyInput ariaLabel="attendance start date" min="2000-01-01" max={range.to} value={range.from} onChange={from => setRange(current => ({ from, to: current.to < from ? from : current.to }))} required /></label>
        <label className="admin-field">To Date<DateDmyInput ariaLabel="attendance end date" min={range.from} max="2100-12-31" value={range.to} onChange={to => setRange(current => ({ from: current.from > to ? to : current.from, to }))} required /></label>
        <SearchBar value={search} onChange={setSearch} placeholder="Search employee" />
        <select className="admin-filter-select" value={department} onChange={event => setDepartment(event.target.value)}>
          <option>All departments</option>{[...new Set([...employees.map(item => item.department), ...rangeAttendance.map(item => item.department)].filter(Boolean))].map(item =>
          <option key={item}>{item}</option>)}</select>
        <select className="admin-filter-select" value={status} onChange={event => setStatus(event.target.value)}>
          <option>All statuses</option><option>Present</option><option>Absent</option><option value="Delayed">Late / Delayed</option><option>Grace Time</option><option>Permission</option><option>Leave</option></select>
      </div>{rangeLoading && !rangeLoaded ? <p className="admin-empty-inline" role="status">Loading attendance records…</p> : !rangeLoaded && rangeError ? <p className="admin-form-error" role="alert">{rangeError}</p> : <>
        {rangeError && <p className="admin-form-error" role="alert">Attendance refresh failed: {rangeError}. Showing the last loaded records.</p>}
        {filtered.length ? <div className="admin-table-wrap">
        <table className="admin-table">
          <thead>
            <tr>
              <th>Date</th>
              <th>Employee</th>
              <th>Check-in</th>
              <th>Check-out</th>
              <th>Working Hours</th>
              <th>Location</th>
              <th>Status</th>
              <th>Photo</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>{pageRows.map(item => {
                const person = employees.find(employee => employee.id === item.employeeId);
                            return <tr key={item.id}>
              <td>{formatDateDMY(item.date)}</td>
              <td>
                <span className="admin-table-primary">{person?.name ?? item.employeeName ?? item.employeeId}</span>
                <span className="admin-table-secondary">{item.employeeId}{item.employeeLinkMissing ? " · Employee profile link unavailable" : ""}</span>
              </td>
              <td>{formatTime12Hour(item.checkIn) || "—"}</td>
              <td>{formatTime12Hour(item.checkOut) || (item.incompleteCheckout ? "Pending" : "—")}</td>
              <td>{item.incompleteCheckout ? <StatusBadge status="Pending">Pending</StatusBadge> : item.workingHours || "—"}</td>
              <td>{item.locationAddress ? <><span className="admin-table-primary">{item.locationAddress}</span>{item.locationCoordinates && <span className="admin-table-secondary">GPS: {item.locationCoordinates}</span>}</> : item.locationCoordinates ? <><span className="admin-table-primary">Address unavailable</span><span className="admin-table-secondary">GPS: {item.locationCoordinates}</span></> : item.location || "—"}</td>
              <td>
                <StatusBadge>{item.status || attendanceStatus(item.checkIn)}</StatusBadge>
              </td>
              <td><span className="admin-table-secondary">GPS: {item.gpsVerified ? "Captured" : "Not captured"}</span><span className="admin-table-secondary">Photo: {item.hasPhoto ? "Submitted" : "Not submitted"}</span>{item.hasPhoto && <button type="button" className="admin-button admin-button--secondary" onClick={() => setPhotoRecord({ ...item, employeeName: person?.name ?? item.employeeName })}>View Photo</button>}</td>
              <td><div className="admin-table-actions"><button type="button" className="admin-button admin-button--text" onClick={() => setDetailRecord({ ...item, employeeName: person?.name ?? item.employeeName })}>View</button><button type="button" className="admin-button admin-button--text" onClick={() => setEditingRecord({ ...item, employeeName: person?.name ?? item.employeeName })}>Edit</button></div></td>
            </tr>;
                        })}</tbody>
        </table>
      </div> : <EmptyState title="No attendance records" description="There are no records for the selected filters." />}
        <div className="admin-attendance-pagination"><span>Page {safePage} of {pageCount}</span><div className="admin-attendance-page-controls"><button type="button" className="admin-button admin-button--secondary" disabled={safePage <= 1} onClick={() => setAttendancePage(page => Math.max(1, page - 1))}>Previous</button>{Array.from({ length: pageCount }, (_, index) => index + 1).map(page => <button type="button" key={page} className={`admin-button ${page === safePage ? "admin-button--primary" : "admin-button--secondary"}`} aria-current={page === safePage ? "page" : undefined} onClick={() => setAttendancePage(page)}>{page}</button>)}<button type="button" className="admin-button admin-button--secondary" disabled={safePage >= pageCount} onClick={() => setAttendancePage(page => Math.min(pageCount, page + 1))}>Next</button></div></div>
      </>}</div>
  </div>
  <section className="admin-card admin-attendance-audit-panel">
    <div className="admin-card-header"><div><h2>Attendance audit history</h2><p>All recorded attendance changes by administrators, newest first.</p></div><div className="admin-attendance-audit-actions"><button className="admin-button admin-button--secondary" type="button" onClick={() => setAuditOpen(value => !value)}>{auditOpen ? "Hide audit history" : "View audit history"}</button>{auditOpen && <button className="admin-button admin-button--primary" type="button" onClick={exportAuditPdf}>Download Complete Audit PDF</button>}</div></div>
    {auditOpen && <div className="admin-card-body">
      <div className="admin-attendance-audit-filters">
        <label className="admin-field">Search employee name or ID<input value={auditFilters.employeeSearch} onChange={event => { setAuditFilters(current => ({ ...current, employeeSearch: event.target.value })); setAuditPage(1); }} /></label>
        <label className="admin-field">Search admin name or ID<input value={auditFilters.adminSearch} onChange={event => { setAuditFilters(current => ({ ...current, adminSearch: event.target.value })); setAuditPage(1); }} /></label>
        <label className="admin-field">Attendance date from<DateDmyInput ariaLabel="audit attendance start date" value={auditFilters.from} onChange={from => { setAuditFilters(current => ({ ...current, from })); setAuditPage(1); }} /></label>
        <label className="admin-field">Attendance date to<DateDmyInput ariaLabel="audit attendance end date" value={auditFilters.to} onChange={to => { setAuditFilters(current => ({ ...current, to })); setAuditPage(1); }} /></label>
        <label className="admin-field">Action type<select value={auditFilters.action} onChange={event => { setAuditFilters(current => ({ ...current, action: event.target.value })); setAuditPage(1); }}><option value="">All actions</option><option value="updated">Attendance updated</option><option value="manual_created">Admin manually marked attendance</option></select></label>
        <button className="admin-button admin-button--secondary admin-attendance-audit-clear" type="button" onClick={() => { setAuditFilters({ employeeSearch: "", adminSearch: "", from: "", to: "", action: "" }); setAuditPage(1); }}>Clear filters</button>
      </div>
      {auditHistorySince && <p className="admin-attendance-history-note">Recorded audit history available since {formatDateDMY(auditHistorySince)}.</p>}{auditError && <p className="admin-form-error" role="alert">{auditError}</p>}
      {auditLoading ? <p role="status">Loading audit history…</p> : auditItems.length ? <div className="admin-table-wrap"><table className="admin-table"><thead><tr><th>Employee</th><th>Attendance Date</th><th>Modified By</th><th>Action</th><th>Changes</th><th>Modified On</th><th>Reason</th></tr></thead><tbody>{auditItems.map(item => { const fields = item.changedFields?.length ? item.changedFields : Object.keys(item.previousValues || {}).filter(field => JSON.stringify(item.previousValues?.[field]) !== JSON.stringify(item.updatedValues?.[field])); return <tr key={item._id}><td><span className="admin-table-primary">{item.employeeName || "Name unavailable"}</span><span className="admin-table-secondary">{item.employeeId || "ID unavailable"}</span></td><td>{formatDateDMY(item.workDate || item.previousValues?.date)}</td><td><span className="admin-table-primary">{item.adminName || "Name unavailable"}</span><span className="admin-table-secondary">{item.adminEmployeeId || item.adminId || "ID unavailable"}</span></td><td>{item.action === "manual_created" ? "Admin manually marked attendance" : "Attendance correction"}</td><td><ul className="admin-attendance-audit-summary">{auditChangeSummary(item, fields).map((line, index) => <li key={`${item._id}-${index}`}>{line}</li>)}</ul><button type="button" className="admin-button admin-button--text" onClick={() => setAuditDetail(item)}>View Details</button></td><td>{item.modifiedAt ? <>{formatDateDMY(item.modifiedAt)}<span className="admin-table-secondary">{new Date(item.modifiedAt).toLocaleTimeString("en-US", { hour: "2-digit", minute: "2-digit", hour12: true })}</span></> : "Not recorded"}</td><td>{item.reason || "Not recorded"}</td></tr>; })}</tbody></table></div> : <p>No recorded attendance changes match these filters.</p>}
      <div className="admin-attendance-pagination"><span>Page {auditPage} of {auditPages}</span><div className="admin-attendance-page-controls"><button type="button" className="admin-button admin-button--secondary" disabled={auditPage <= 1 || auditLoading} onClick={() => setAuditPage(value => value - 1)}>Previous</button>{auditPageTokens.map((token, index) => typeof token === "number" ? <button type="button" key={token} className={`admin-button ${token === auditPage ? "admin-button--primary" : "admin-button--secondary"}`} aria-current={token === auditPage ? "page" : undefined} disabled={auditLoading} onClick={() => setAuditPage(token)}>{token}</button> : <span key={`${token}-${index}`} aria-hidden="true">…</span>)}<button type="button" className="admin-button admin-button--secondary" disabled={auditPage >= auditPages || auditLoading} onClick={() => setAuditPage(value => value + 1)}>Next</button></div></div>
    </div>}
  </section>
  {photoRecord && <AttendancePhotoPreview record={photoRecord} onClose={() => setPhotoRecord(null)} />}
  {detailRecord && <AttendanceRecordDetails record={detailRecord} onClose={() => setDetailRecord(null)} />}
  {editingRecord && <AttendanceCorrection record={editingRecord} onClose={() => setEditingRecord(null)} onSave={saveAttendanceCorrection} />}
  {creatingManual && <AttendanceCorrection employees={employees} onClose={() => setCreatingManual(false)} onSave={saveAttendanceCorrection} />}
  {auditDetail && <AttendanceAuditDetails item={auditDetail} onClose={() => setAuditDetail(null)} />}
</>;
}




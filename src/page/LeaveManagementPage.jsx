import { useMemo, useState } from "react";
import PageHeader from "../components/common/PageHeader/PageHeader.jsx";
import Pagination from "../components/common/Pagination/Pagination.jsx";
import Modal from "../components/common/Modal/Modal.jsx";
import StatusBadge from "../components/common/StatusBadge/StatusBadge.jsx";
import EmptyState from "../components/common/EmptyState/EmptyState.jsx";
import SearchBar from "../components/common/SearchBar/SearchBar.jsx";
import EmployeeIdentity from "../components/common/EmployeeIdentity/EmployeeIdentity.jsx";
import { formatDate } from "../utils/dateUtils.js";
import "../components/attendance/AttendanceSummary/AttendanceSummary.css";
import "./LeaveManagementPage.css";

const time = value => value ? new Intl.DateTimeFormat("en-IN", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Kolkata" }).format(new Date(value)) : "Date unavailable";
export default function LeaveManagementPage({ leaves = [], reviewLeave, reviewLeaveCancellation }) {
  const params = new URLSearchParams(window.location.search);
  const [status, setStatus] = useState(["Pending", "Approved", "Rejected", "Cancelled"].includes(params.get("status")) ? params.get("status") : "All requests");
  const [search, setSearch] = useState("");
  const [type, setType] = useState("All types");
  const [department, setDepartment] = useState("");
  const departments = useMemo(() => [...new Set(leaves.map(item => item.department).filter(Boolean))].sort((a, b) => a.localeCompare(b)), [leaves]);
  const [reviewError, setReviewError] = useState("");
  const [submittedFrom, setSubmittedFrom] = useState("");
  const [submittedTo, setSubmittedTo] = useState("");
  const [leaveFrom, setLeaveFrom] = useState("");
  const [leaveTo, setLeaveTo] = useState("");
  const [page, setPage] = useState(1);
  const [review, setReview] = useState(null);
  const [decision, setDecision] = useState("");
  const [rejectionReason, setRejectionReason] = useState("");
  const [saving, setSaving] = useState(false);
  const [details, setDetails] = useState(null);
  const [employee, setEmployee] = useState(null);
  const [cancelReview, setCancelReview] = useState(null);
  const filtered = useMemo(() => leaves.filter(item => {
    const submitted = item.submittedAt ? new Date(item.submittedAt).toISOString().slice(0, 10) : "";
    return (status === "All requests" || item.status === status) && (type === "All types" || String(item.type || "").toLowerCase() === type.toLowerCase()) && (!department || item.department === department) && `${item.employeeName} ${item.employeeId} ${item.department || ""}`.toLowerCase().includes(search.trim().toLowerCase()) && (!submittedFrom || submitted >= submittedFrom) && (!submittedTo || submitted <= submittedTo) && (!leaveFrom || item.endDate >= leaveFrom) && (!leaveTo || item.startDate <= leaveTo);
  }).sort((a, b) => (b.submittedAt || "").localeCompare(a.submittedAt || "")), [leaves, status, type, department, search, submittedFrom, submittedTo, leaveFrom, leaveTo]);
  const pageCount = Math.max(1, Math.ceil(filtered.length / 10));
  const visible = filtered.slice((page - 1) * 10, page * 10);
  const today = new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" });
  const month = today.slice(0, 7);
  const pending = leaves.filter(item => item.status === "Pending").length;
  const approved = leaves.filter(item => item.status === "Approved").length;
  const rejected = leaves.filter(item => item.status === "Rejected").length;
  const days = leaves.reduce((sum, item) => sum + (item.status === "Cancelled" || item.status === "Rejected" ? 0 : Number(item.days) || 0), 0);
  const stats = [["Pending review", pending], ["Approved", approved], ["Rejected", rejected], ["Leave days requested", days], ["Requests this month", leaves.filter(item => item.submittedAt?.slice(0, 7) === month).length], ["Employees on leave today", leaves.filter(item => item.status === "Approved" && item.startDate <= today && item.endDate >= today).length], ["Upcoming approved leaves", leaves.filter(item => item.status === "Approved" && item.startDate > today).length]];
  function clearFilters() { setStatus("All requests"); setSearch(""); setType("All types"); setDepartment(""); setSubmittedFrom(""); setSubmittedTo(""); setLeaveFrom(""); setLeaveTo(""); setPage(1); }
  async function confirmReview() {
    if (!review || saving || (decision === "Rejected" && !rejectionReason.trim())) return;
    setSaving(true);
    try { if (await reviewLeave(review.id, decision, rejectionReason.trim())) { setReview(null); setRejectionReason(""); setReviewError(""); } else setReviewError("The request could not be saved. Check your connection and try again."); }
    catch (error) { setReviewError(error.message || "The request could not be saved. Try again."); }
    finally { setSaving(false); }
  }
  return <>
    <PageHeader title="Leave requests" description="Review employee leave requests and record decisions." />
    <div className="admin-metric-grid">{stats.map(([label, value]) => <div className="admin-metric" key={label}><span className="admin-metric-label">{label}</span><b className="admin-metric-value">{value}</b></div>)}</div>
    {leaves.some(item => item.cancellationStatus === "Pending") && <div className="admin-card"><div className="admin-card-header"><div><h2>Cancellation requests</h2><p>Approved leave remains active until a cancellation is approved.</p></div></div><div className="admin-card-body">{leaves.filter(item => item.cancellationStatus === "Pending").map(item => <div key={item.id} className="admin-toolbar" style={{ justifyContent: "space-between" }}><span>{item.employeeName} | {item.type} | {formatDate(item.startDate)} – {formatDate(item.endDate)}<small className="admin-table-secondary">Reason: {item.cancellationReason}</small></span><span><button className="admin-button admin-button--primary" onClick={() => { setRejectionReason(""); setCancelReview({ item, status: "Approved" }); }}>Approve cancellation</button> <button className="admin-button admin-button--danger" onClick={() => { setRejectionReason(""); setCancelReview({ item, status: "Rejected" }); }}>Reject cancellation</button></span></div>)}</div></div>}
    <div className="admin-card"><div className="admin-card-header"><div><h2>Leave management</h2><p>{filtered.length} matching request{filtered.length === 1 ? "" : "s"}</p></div></div>
      <div className="admin-card-body"><div className="admin-leave-filter-panel"><div className="admin-toolbar admin-leave-primary-filters"><SearchBar value={search} onChange={value => { setSearch(value); setPage(1); }} placeholder="Search employee name, ID or department" /><select className="admin-filter-select" value={department} onChange={event => { setDepartment(event.target.value); setPage(1); }}><option value="">All departments</option>{departments.map(item => <option key={item} value={item}>{item}</option>)}</select><select className="admin-filter-select" value={type} onChange={event => { setType(event.target.value); setPage(1); }}><option>All types</option>{[...new Map(leaves.map(item => [String(item.type || "").toLowerCase(), item.type]).filter(([key]) => key && key !== "unpaid leave")).values()].map(item => <option key={item} value={item}>{item}</option>)}{["Half-day", "Permission", "Unpaid leave"].filter(value => !leaves.some(item => String(item.type || "").toLowerCase() === value.toLowerCase())).map(item => <option key={item} value={item}>{item}</option>)}</select><select className="admin-filter-select" value={status} onChange={event => { setStatus(event.target.value); setPage(1); }}><option>All requests</option>{["Pending", "Approved", "Rejected", "Cancelled"].map(item => <option key={item}>{item}</option>)}</select></div>
        <div className="admin-toolbar admin-leave-date-filters"><label>Submitted from <input aria-label="Submitted from" type="date" value={submittedFrom} onChange={event => { setSubmittedFrom(event.target.value); setPage(1); }} /></label><label>Submitted to <input aria-label="Submitted to" type="date" value={submittedTo} onChange={event => { setSubmittedTo(event.target.value); setPage(1); }} /></label><label>Leave starts <input aria-label="Leave starts" type="date" value={leaveFrom} onChange={event => { setLeaveFrom(event.target.value); setPage(1); }} /></label><label>Leave ends <input aria-label="Leave ends" type="date" value={leaveTo} onChange={event => { setLeaveTo(event.target.value); setPage(1); }} /></label><button className="admin-button admin-button--secondary" onClick={clearFilters}>Clear filters</button></div></div></div>
      {visible.length ? <div className="admin-table-wrap admin-leave-table-wrap"><table className="admin-table"><thead><tr><th>Employee</th><th>Leave type</th><th>Dates</th><th>Days</th><th>Submitted</th><th>Reason</th><th>Reviewed by / date</th><th>Status</th><th>Actions</th></tr></thead><tbody>{visible.map(item => <tr key={item.id}><td><button type="button" className="admin-button admin-button--text admin-leave-employee-link" onClick={() => setEmployee(item.employeeId)}><EmployeeIdentity name={item.employeeName} employeeId={item.employeeId} singleLine /></button></td><td>{item.type}<span className="admin-table-secondary">{item.duration || "Full Day"}</span></td><td>{formatDate(item.startDate)} – {formatDate(item.endDate)}</td><td>{item.days}</td><td>{time(item.submittedAt)}</td><td title={undefined}>{item.reason?.length > 40 ? `${item.reason.slice(0, 40)}…` : item.reason}</td><td>{item.reviewedBy || "Not reviewed"}<span className="admin-table-secondary">{item.reviewedAt ? time(item.reviewedAt) : "—"}</span></td><td><StatusBadge>{item.status}</StatusBadge></td><td><div className="admin-table-actions"><button className="admin-button admin-button--text" onClick={() => setDetails(item)}>Details</button>{item.status === "Pending" && <><button className="admin-button admin-button--text" onClick={() => { setReview(item); setDecision("Approved"); setReviewError(""); }}>Approve</button><button className="admin-button admin-button--text" onClick={() => { setReview(item); setDecision("Rejected"); setRejectionReason(""); setReviewError(""); }}>Reject</button></>}</div></td></tr>)}</tbody></table></div> : <EmptyState title="No leave requests" description="No requests match the selected filters." />}
        <Pagination page={page} pages={pageCount} onPageChange={setPage} className="admin-leave-pagination" />
      </div>
    {details && <Modal title="Leave request details" onClose={() => setDetails(null)}><div className="admin-detail-grid">{[["Employee", details.employeeName], ["Employee ID", details.employeeId], ["Department", details.department || "Unassigned"], ["Leave type", details.type], ["From date", formatDate(details.startDate)], ["To date", formatDate(details.endDate)], ["Total days", details.days], ["Duration", details.duration || "Full Day"], ["Reason", details.reason], ["Submitted", time(details.submittedAt)], ["Status", details.status], ["Reviewed by", details.reviewedBy || "Not reviewed"], ["Reviewed date", details.reviewedAt ? time(details.reviewedAt) : "—"], ...(details.status === "Rejected" ? [["Rejection reason", details.rejectionReason || "Not provided"]] : [])].map(([key, value]) => <div key={key}><small>{key}</small><b>{value}</b></div>)}</div></Modal>}
    {employee !== null && <Modal title="Employee leave history" onClose={() => setEmployee(null)}><p>History for employee ID {employee}: {leaves.filter(item => item.employeeId === employee).length} request(s).</p>{leaves.filter(item => item.employeeId === employee).map(item => <p key={item.id}>{item.type} – {formatDate(item.startDate)} – {formatDate(item.endDate)} | {item.status} <button className="admin-button admin-button--text" onClick={() => { setEmployee(null); setDetails(item); }}>Details</button></p>)}</Modal>}
    {review && <Modal title={`${decision} leave request`} onClose={() => !saving && setReview(null)}><p>{decision} {review.employeeName}’s {review.type.toLowerCase()} request for {formatDate(review.startDate)} – {formatDate(review.endDate)}?</p>{decision === "Rejected" && <label>Rejection reason<textarea value={rejectionReason} onChange={event => setRejectionReason(event.target.value)} rows="3" required aria-invalid={!rejectionReason.trim()} /></label>}{reviewError && <p className="admin-form-error" role="alert">{reviewError}</p>}<div className="admin-form-actions"><button className="admin-button admin-button--secondary" disabled={saving} onClick={() => { setReview(null); setReviewError(""); }}>Cancel</button><button className={`admin-button ${decision === "Rejected" ? "admin-button--danger" : "admin-button--primary"}`} disabled={saving || (decision === "Rejected" && !rejectionReason.trim())} onClick={confirmReview}>{saving ? "Saving…" : `Confirm ${decision.toLowerCase()}`}</button></div></Modal>}
    {cancelReview && <Modal title={`${cancelReview.status} cancellation`} onClose={() => !saving && setCancelReview(null)}><p>{cancelReview.status} {cancelReview.item.employeeName}’s request to cancel approved {cancelReview.item.type.toLowerCase()} leave?</p>{cancelReview.status === "Rejected" && <label>Reason<textarea value={rejectionReason} onChange={event => setRejectionReason(event.target.value)} required /></label>}<div className="admin-form-actions"><button className="admin-button admin-button--secondary" disabled={saving} onClick={() => setCancelReview(null)}>Cancel</button><button className="admin-button admin-button--primary" disabled={saving || (cancelReview.status === "Rejected" && !rejectionReason.trim())} onClick={async () => { setSaving(true); try { if (await reviewLeaveCancellation(cancelReview.item.id, cancelReview.status, rejectionReason.trim())) { setCancelReview(null); setRejectionReason(""); } } finally { setSaving(false); } }}>{saving ? "Saving…" : `Confirm ${cancelReview.status.toLowerCase()}`}</button></div></Modal>}
  </>;
}

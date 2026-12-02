import { useMemo, useState } from "react";
import PageHeader from "../components/common/PageHeader/PageHeader.jsx";
import Modal from "../components/common/Modal/Modal.jsx";
import ConfirmDialog from "../components/common/ConfirmDialog/ConfirmDialog.jsx";
import StatusBadge from "../components/common/StatusBadge/StatusBadge.jsx";
import EmptyState from "../components/common/EmptyState/EmptyState.jsx";
import SearchBar from "../components/common/SearchBar/SearchBar.jsx";
import { formatDate } from "../utils/dateUtils.js";
import "../components/attendance/AttendanceSummary/AttendanceSummary.css";
export default function LeaveManagementPage({
  leaves,
  reviewLeave
}) {
  const [status, setStatus] = useState(() => ["Pending", "Approved", "Rejected", "Cancelled"].includes(new URLSearchParams(window.location.search).get("status")) ? new URLSearchParams(window.location.search).get("status") : "All requests");
  const [search, setSearch] = useState("");
  const [review, setReview] = useState(null);
  const [decision, setDecision] = useState("");
  const [details, setDetails] = useState(null);
  const filtered = useMemo(() => leaves.filter(item => (status === "All requests" || item.status === status) && `${item.employeeName} ${item.employeeId} ${item.type} ${item.startDate} ${item.endDate}`.toLowerCase().includes(search.toLowerCase())).sort((a, b) => b.submittedAt.localeCompare(a.submittedAt)), [leaves, status, search]);
  const pending = leaves.filter(item => item.status === "Pending").length;
  const approved = leaves.filter(item => item.status === "Approved").length;
  const rejected = leaves.filter(item => item.status === "Rejected").length;
  const days = leaves.reduce((sum, item) => sum + (item.status === "Cancelled" ? 0 : Number(item.days) || 0), 0);
  return <>
  <PageHeader title="Leave requests" description="Review employee leave requests and record decisions." />
  <div className="admin-metric-grid">
    <div className="admin-metric">
      <span className="admin-metric-label">Pending review</span>
      <b className="admin-metric-value">{pending}</b>
      <small className="admin-metric-note">Needs a decision</small>
    </div>
    <div className="admin-metric">
      <span className="admin-metric-label">Approved</span>
      <b className="admin-metric-value">{approved}</b>
      <small className="admin-metric-note">All stored requests</small>
    </div>
    <div className="admin-metric">
      <span className="admin-metric-label">Rejected</span>
      <b className="admin-metric-value">{rejected}</b>
      <small className="admin-metric-note">All stored requests</small>
    </div>
    <div className="admin-metric">
      <span className="admin-metric-label">Leave days requested</span>
      <b className="admin-metric-value">{days}</b>
      <small className="admin-metric-note">Across all requests</small>
    </div>
  </div>
  <div className="admin-card">
    <div className="admin-card-header">
      <div>
        <h2>Leave management</h2>
        <p>{filtered.length} request{filtered.length === 1 ? "" : "s"}</p>
      </div>
      <select className="admin-filter-select" value={status} onChange={event => setStatus(event.target.value)}>
        <option>All requests</option>{["Pending", "Approved", "Rejected", "Cancelled"].map(item =>
        <option key={item}>{item}</option>)}</select>
    </div>
    <div className="admin-card-body">
      <div className="admin-toolbar">
        <SearchBar value={search} onChange={setSearch} placeholder="Search employee, type or date" />
      </div>
            {filtered.length ? <div className="admin-table-wrap">
        <table className="admin-table">
          <thead>
            <tr>
              <th>Employee</th>
              <th>Leave type</th>
              <th>Dates</th>
              <th>Days</th>
              <th>Submitted</th>
              <th>Status</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>{filtered.map(item =>
            <tr key={item.id}>
              <td>
                <span className="admin-table-primary">{item.employeeName}</span>
                <span className="admin-table-secondary">{item.employeeId}</span>
              </td>
              <td>{item.type}</td>
              <td>{formatDate(item.startDate)} – {formatDate(item.endDate)}</td>
              <td>{item.days}</td>
              <td>{formatDate(item.submittedAt)}</td>
              <td>
                <StatusBadge>{item.status}</StatusBadge>
              </td>
              <td>
                <div className="admin-table-actions">
                  <button className="admin-button admin-button--text" onClick={() => setDetails(item)}>Details</button>{item.status === "Pending" && <>
<button className="admin-button admin-button--text" onClick={() => {
                        setReview(item);
                        setDecision("Approved");
                                        }}>Approve</button>
<button className="admin-button admin-button--text" onClick={() => {
                        setReview(item);
                        setDecision("Rejected");
                                      }}>Reject</button>
              </>}</div>
          </td>
        </tr>)}</tbody>
    </table>
  </div> : <EmptyState title="No leave requests" description="No requests match the selected filters." />}
</div>
</div>
{details && <Modal title="Leave request details" onClose={() => setDetails(null)}>
  <div className="admin-detail-grid">{[["Employee", details.employeeName], ["Type", details.type], ["Dates", `${formatDate(details.startDate)} – ${formatDate(details.endDate)}`], ["Days", details.days], ["Status", details.status], ["Reason", details.reason]].map(([key, value]) =>
    <div key={key}>
      <small>{key}</small>
      <b>{value}</b>
    </div>)}</div>
</Modal>}
  {review && <ConfirmDialog title={`${decision} leave request?`} message={`${decision} ${review.employeeName}'s ${review.type.toLowerCase()} request for ${formatDate(review.startDate)}?`} confirmLabel={decision} danger={decision === "Rejected"} onCancel={() => setReview(null)} onConfirm={async () => {
      const saved = await reviewLeave(review.id, decision);
      if (!saved) return;
      setReview(null);
    }} />}
</>;
}

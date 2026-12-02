import StatusBadge from "../../common/StatusBadge/StatusBadge.jsx";
import EmptyState from "../../common/EmptyState/EmptyState.jsx";
import { formatDate } from "../../../utils/dateUtils.js";
import "./LeaveTable.css";
export default function LeaveTable({
  leaves = [],
  onReview,
  onDetails
}) {
  if (!leaves.length) return <EmptyState title="No leave requests" />;
  return <div className="admin-table-wrap admin-leave-table">
  <table className="admin-table">
    <thead>
      <tr>
        <th>Employee</th>
        <th>Type</th>
        <th>Dates</th>
        <th>Days</th>
        <th>Status</th>
        <th>Review</th>
      </tr>
    </thead>
    <tbody>{leaves.map(item =>
      <tr key={item.id}>
        <td>{item.employeeName}</td>
        <td>{item.type}</td>
        <td>{formatDate(item.startDate)} – {formatDate(item.endDate)}</td>
        <td>{item.days}</td>
        <td>
          <StatusBadge>{item.status}</StatusBadge>
        </td>
        <td>
          <div className="admin-table-actions">
            <button className="admin-button admin-button--text" onClick={() => onDetails?.(item)}>Details</button>{item.status === "Pending" && <>
              <button className="admin-button admin-button--text" onClick={() => onReview?.(item, "Approved")}>Approve</button>
              <button className="admin-button admin-button--text" onClick={() => onReview?.(item, "Rejected")}>Reject</button>
            </>}</div>
        </td>
      </tr>)}</tbody>
  </table>
</div>;
}

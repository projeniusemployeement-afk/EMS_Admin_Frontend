import { formatDate } from "../../../utils/dateUtils.js";
import StatusBadge from "../../common/StatusBadge/StatusBadge.jsx";
import "./RecentActivity.css";
export default function RecentActivity({
  items = []
}) {
  return <section className="admin-card">
  <div className="admin-card-header">
    <h2>Recent activity</h2>
  </div>
  <div className="admin-dashboard-list">{items.map(item =>
    <div className="admin-activity-row" key={item.id}>
      <span className="admin-activity-dot" />
      <div>
        <b>{item.label}</b>
        <small>{formatDate(item.date)}</small>
      </div>
      <StatusBadge>{item.status}</StatusBadge>
    </div>)}</div>
</section>;
}

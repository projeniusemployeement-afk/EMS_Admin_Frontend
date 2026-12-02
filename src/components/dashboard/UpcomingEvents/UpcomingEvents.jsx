import { formatDate } from "../../../utils/dateUtils.js";
import StatusBadge from "../../common/StatusBadge/StatusBadge.jsx";
import EmptyState from "../../common/EmptyState/EmptyState.jsx";
import "./UpcomingEvents.css";
export default function UpcomingEvents({
  events = []
}) {
  const upcoming = events.filter(item => item.status === "Published").sort((a, b) => a.startDate.localeCompare(b.startDate));
  if (!upcoming.length) return <EmptyState title="No upcoming events" />;
  return <section className="admin-card">
  <div className="admin-card-header">
    <h2>Upcoming events</h2>
  </div>
  <div className="admin-dashboard-list">{upcoming.map(item =>
    <div className="admin-upcoming-row" key={item.id}>
      <span className="admin-upcoming-date">{formatDate(item.startDate, {
            month: "short",
            day: "numeric"
                })}</span>
      <div>
        <b>{item.title}</b>
        <small>{item.category}</small>
      </div>
      <StatusBadge>{item.status}</StatusBadge>
    </div>)}</div>
</section>;
}

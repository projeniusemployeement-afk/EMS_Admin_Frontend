import EventDetails from "../EventDetails/EventDetails.jsx";
import EmptyState from "../../common/EmptyState/EmptyState.jsx";
import "./EventList.css";
export default function EventList({
  events = [],
  onEdit,
  onDelete,
  onStatusChange
}) {
  if (!events.length) return <EmptyState title="No events scheduled" />;
  return <div className="admin-calendar-event-list">{events.map(event =>
  <div key={event.id}>
    <EventDetails event={event} />
    <div className="admin-table-actions">
      <button className="admin-button admin-button--text" onClick={() => onEdit?.(event)}>Edit</button>
      <button className="admin-button admin-button--text" onClick={() => onStatusChange?.(event, event.status === "Published" ? "Draft" : "Published")}>{event.status === "Published" ? "Unpublish" : "Publish"}</button>
      <button className="admin-button admin-button--text" onClick={() => onDelete?.(event)}>Delete</button>
    </div>
  </div>)}</div>;
}

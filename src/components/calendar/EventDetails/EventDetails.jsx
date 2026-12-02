import StatusBadge from "../../common/StatusBadge/StatusBadge.jsx";
import "./EventDetails.css";
export default function EventDetails({
  event
}) {
  if (!event) return null;
  return <article className="admin-event-card">
  <div className="admin-event-card-top">
    <StatusBadge>{event.status}</StatusBadge>
    <span>{event.category === "Other" ? event.customCategory : event.category}</span>
  </div>
  <h3>{event.title}</h3>
  <p>{event.description || "No description."}</p>
  <small>{event.startDate}{event.endDate !== event.startDate ? ` – ${event.endDate}` : ""} · {event.allDay ? "Full day" : `${event.startTime || "Time TBD"} – ${event.endTime || ""}`} · {event.audience === "Other" ? event.customAudience : event.audience}</small>
</article>;
}

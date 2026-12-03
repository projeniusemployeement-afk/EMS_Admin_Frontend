import "./EmptyState.css";
export default function EmptyState({
  title = "Nothing here yet",
  description = "Try adjusting your filters or add a new item."
}) {
  return <div className="admin-empty-state">
    <span aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H20v16H6.5A2.5 2.5 0 0 0 4 21.5z" /><path d="M4 5.5v16M8 7h8M8 11h7" /></svg></span>
    <h3>{title}</h3>
    <p>{description}</p>
  </div>;
}

import "./EmptyState.css";
export default function EmptyState({
  title = "Nothing here yet",
  description = "Try adjusting your filters or add a new item."
}) {
  return <div className="admin-empty-state">
  <span>⌕</span>
  <h3>{title}</h3>
  <p>{description}</p>
</div>;
}

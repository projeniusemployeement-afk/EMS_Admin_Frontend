import "./PageHeader.css";
export default function PageHeader({
  eyebrow = "PEOPLE OPERATIONS",
  title,
  description,
  action,
  actionLabel,
  onAction,
  actions
}) {
  return <div className="admin-page-header">
  <div>
    <span className="admin-eyebrow">{eyebrow}</span>
    <h1>{title}</h1>{description && <p>{description}</p>}</div>{actions || (actionLabel && <button className="admin-button admin-button--primary" type="button" onClick={onAction}>{action ?? "+"} {actionLabel}</button>)}</div>;
}

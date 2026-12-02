import "./StatusBadge.css";
export default function StatusBadge({
  children,
  status = children
}) {
  const tone = String(status ?? "unknown").toLowerCase().replaceAll(/[^a-z0-9]+/g, "-");
  return <span className={`admin-status admin-status--${tone}`}>{children}</span>;
}

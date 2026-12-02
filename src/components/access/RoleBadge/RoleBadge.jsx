import "./RoleBadge.css";
export default function RoleBadge({
  role
}) {
  return <span className={`admin-role-badge admin-role-badge--${role}`}>{String(role ?? "unknown").replaceAll("_", " ")}</span>;
}

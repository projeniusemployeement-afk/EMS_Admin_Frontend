import "./DashboardStats.css";
export default function DashboardStats({
  items = []
}) {
  return <div className="admin-metric-grid">{items.map(item =>
  <div className="admin-metric" key={item.label}>
    <span className="admin-metric-label">{item.label}</span>
    <b className="admin-metric-value">{item.value}</b>
    <small className="admin-metric-note">{item.note}</small>
  </div>)}</div>;
}

import "./LeaveFilters.css";
export default function LeaveFilters({
  status = "All requests",
  onChange
}) {
  return <select aria-label="Filter leave requests" className="admin-filter-select" value={status} onChange={event => onChange(event.target.value)}>
  <option>All requests</option>{["Pending", "Approved", "Rejected", "Cancelled"].map(item =>
  <option key={item}>{item}</option>)}</select>;
}

import "./AttendanceFilters.css";
export default function AttendanceFilters({
  employees = [],
  month,
  onMonthChange,
  employeeId = "All employees",
  onEmployeeChange,
  status = "All statuses",
  onStatusChange
}) {
  return <div className="admin-toolbar admin-attendance-filters">
  <label className="admin-field">Month<input type="month" value={month} onChange={event => onMonthChange(event.target.value)} />
  </label>
  <select className="admin-filter-select" value={employeeId} onChange={event => onEmployeeChange(event.target.value)}>
    <option>All employees</option>{employees.map(item =>
    <option key={item.id} value={item.id}>{item.name}</option>)}</select>
  <select className="admin-filter-select" value={status} onChange={event => onStatusChange(event.target.value)}>
    <option>All statuses</option>{["Present", "Grace Time", "Delayed", "Half-day", "Absent", "Leave", "Permission"].map(item =>
    <option key={item}>{item}</option>)}</select>
</div>;
}

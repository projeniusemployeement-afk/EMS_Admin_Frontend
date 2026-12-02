import SearchBar from "../../common/SearchBar/SearchBar.jsx";
import "./EmployeeFilters.css";
export default function EmployeeFilters({
  search,
  onSearch,
  department,
  onDepartment,
  status,
  onStatus,
  departments = []
}) {
  return <div className="admin-toolbar admin-employee-filters">
  <SearchBar value={search} onChange={onSearch} placeholder="Search name, ID or email" />
  <select className="admin-filter-select" value={department} onChange={event => onDepartment(event.target.value)}>
    <option>All departments</option>{departments.map(item =>
    <option key={item}>{item}</option>)}</select>
  <select className="admin-filter-select" value={status} onChange={event => onStatus(event.target.value)}>
    <option>All statuses</option>{["Active", "On leave", "Inactive"].map(item =>
    <option key={item}>{item}</option>)}</select>
</div>;
}

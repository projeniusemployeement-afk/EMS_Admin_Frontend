import StatusBadge from "../../common/StatusBadge/StatusBadge.jsx";
import EmptyState from "../../common/EmptyState/EmptyState.jsx";
import "./EmployeeTable.css";
export default function EmployeeTable({
  employees,
  onView
}) {
  if (!employees.length) return <EmptyState title="No employees match" />;
  return <div className="admin-table-wrap admin-employee-table">
  <table className="admin-table">
    <thead>
      <tr>
        <th>Employee</th>
        <th>Employee ID</th>
        <th>Department</th>
        <th>Job title</th>
        <th>Phone</th>
        <th>Date of Joining</th>
        <th>Status</th>
        <th>Actions</th>
      </tr>
    </thead>
    <tbody>{employees.map(item =>
      <tr key={item.id}>
        <td>
          <span className="admin-table-primary">{item.name}</span>
          <span className="admin-table-secondary">{item.email}</span>
        </td>
        <td>{item.id}</td>
        <td>{item.department}</td>
        <td>{item.designation}</td>
        <td>{item.phone || "Not Provided"}</td>
        <td>{item.joinedDate || "Not Provided"}</td>
        <td>
          <StatusBadge status={item.status}>{item.status}</StatusBadge>
        </td>
        <td>
          <div className="admin-table-actions">
            <button className="admin-button admin-button--text" onClick={() => onView(item)}>View</button>
          </div>
        </td>
      </tr>)}</tbody>
  </table>
</div>;
}

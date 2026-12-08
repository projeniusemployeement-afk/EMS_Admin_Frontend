import "./EmployeeIdentity.css";

export default function EmployeeIdentity({ name, employeeId, className = "" }) {
  return <span className={`admin-employee-identity ${className}`.trim()}>
    <span className="admin-employee-identity-name">{name || "Name unavailable"}</span>
    {employeeId && <span className="admin-employee-identity-id">{employeeId}</span>}
  </span>;
}

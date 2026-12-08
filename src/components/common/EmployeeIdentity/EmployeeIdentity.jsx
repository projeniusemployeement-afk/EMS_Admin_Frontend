import "./EmployeeIdentity.css";

export default function EmployeeIdentity({ name, employeeId, className = "", singleLine = false }) {
  return <span className={`admin-employee-identity${singleLine ? " admin-employee-identity--single-line" : ""} ${className}`.trim()}>
    <span className="admin-employee-identity-name" title={name || "Name unavailable"}>{name || "Name unavailable"}</span>
    {employeeId && <span className="admin-employee-identity-id" title={employeeId}>{employeeId}</span>}
  </span>;
}

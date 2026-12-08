import { useEffect, useState } from "react";
import StatusBadge from "../../common/StatusBadge/StatusBadge.jsx";
import "./EmployeeDetails.css";

export default function EmployeeDetails({ employee, onDownloadIdCard, photoUrl = "", photoLoading = false }) {
  const [downloading, setDownloading] = useState(false);
  const [message, setMessage] = useState("");
  const [photoFailed, setPhotoFailed] = useState(false);
  const initials = (employee.name || "?").trim().split(/\s+/).map(part => part[0]).slice(0, 2).join("").toUpperCase();
  useEffect(() => setPhotoFailed(false), [photoUrl]);
  async function downloadCard() {
    setDownloading(true);
    setMessage("");
    try {
      await onDownloadIdCard?.(employee);
      setMessage("Employee ID card downloaded.");
    } catch (error) {
      setMessage(error.message || "The ID card could not be generated.");
    } finally {
      setDownloading(false);
    }
  }
  const fields = [["Employee ID", employee.employeeId || employee.id], ["Login ID", employee.loginId], ["Work email", employee.email], ["Phone number", employee.phone], ["Department", employee.department], ["Designation", employee.designation], ["Date of Joining", employee.joinedDate || "Not Provided"], ["Employment status", employee.status], ["Account role", employee.role || "Staff"]];
  return <div className="admin-employee-profile">
    <div className="admin-employee-profile-head">
      {photoUrl && !photoFailed ? <img className="admin-employee-profile-photo" src={photoUrl} alt={`${employee.name} profile`} onError={() => setPhotoFailed(true)} /> : <span className="admin-employee-profile-fallback" aria-label={photoLoading ? "Loading profile photo" : "Profile photo unavailable"}>{initials}</span>}
      <div><h3>{employee.name}</h3><StatusBadge status={employee.status}>{employee.status}</StatusBadge></div>
    </div>
    <dl>{fields.map(([key, value]) => <div key={key}><dt>{key}</dt><dd>{value || "Not Provided"}</dd></div>)}</dl>
    <div className="admin-form-actions"><button type="button" className="admin-button admin-button--primary admin-employee-id-card-download" onClick={downloadCard} disabled={downloading}><svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M6 3h9l4 4v14H6z"/><path d="M14 3v5h5M9 13h7M9 16h5"/></svg>{downloading ? "Preparing ID card…" : "Download ID Card"}</button></div>
    {message && <p className={message === "Employee ID card downloaded." ? "admin-form-success" : "admin-form-error"} role="status">{message}</p>}
  </div>;
}

import { useEffect, useState } from "react";
import Modal from "../../common/Modal/Modal.jsx";
import StatusBadge from "../../common/StatusBadge/StatusBadge.jsx";
import { adminApi } from "../../../services/api.js";
import { formatDateDMY } from "../../../utils/dateUtils.js";
import { formatTime12Hour } from "../../../utils/timeFormat.js";

const fieldLabel = field => ({ status: "Attendance status", checkIn: "Check-in", checkOut: "Check-out", address: "Location address", location: "Location", date: "Attendance date", workDate: "Attendance date", checkInAt: "Check-in timestamp", checkOutAt: "Check-out timestamp", source: "Attendance source" })[field] || "Other attendance field";
const fieldValue = (field, value) => {
  if (value == null || value === "") return "Not available";
  if (field === "checkIn" || field === "checkOut") return formatTime12Hour(value) || "Not available";
  if (field === "date" || field === "workDate") return formatDateDMY(value);
  if (field === "address") return typeof value === "object" ? value.address || "Updated" : value;
  if (field === "location") return typeof value === "object" ? value.address || "Location updated" : String(value);
  return typeof value === "object" ? "Updated" : String(value);
};

export default function AttendanceRecordDetails({ record, onClose }) {
  const [history, setHistory] = useState([]);
  const [error, setError] = useState("");
  useEffect(() => { let active = true; adminApi.getAttendanceCorrections(record.id).then(data => { if (active) setHistory(Array.isArray(data) ? data : []); }).catch(reason => { if (active) setError(reason.message || "Correction history could not be loaded."); }); return () => { active = false; }; }, [record.id]);
  return <Modal title="Attendance details" onClose={onClose} wide>
    <div className="admin-detail-grid">
      <div><small>Employee name</small><b>{record.employeeName || "Not available"}</b></div><div><small>Employee ID</small><b>{record.employeeId || "Not available"}</b></div><div><small>Department</small><b>{record.department || "Not available"}</b></div><div><small>Attendance date</small><b>{formatDateDMY(record.date)}</b></div>
      <div><small>Attendance status</small><StatusBadge>{record.status || "Not available"}</StatusBadge></div><div><small>Check-in</small><b>{formatTime12Hour(record.checkIn) || "Not recorded"}</b></div><div><small>Check-out</small><b>{formatTime12Hour(record.checkOut) || "Pending"}</b></div><div><small>Total working hours</small><b>{record.incompleteCheckout ? "Pending" : record.workingHours || "Not calculated"}</b></div>
      <div><small>Location address</small><b>{record.locationAddress || "Not available"}</b></div><div><small>GPS status</small><b>{record.gpsVerified ? `Captured (${record.gpsLocation?.accuracyMeters ?? ""} m accuracy)` : "Not captured"}</b></div><div><small>Photo status</small><b>{record.hasPhoto ? "Submitted" : "Not submitted"}</b></div><div><small>Attendance marked by</small><b>{record.source === "admin_manual" ? "Admin (manually corrected)" : record.source === "employee_gps" ? record.adminEdited ? "Employee, later edited by Admin" : "Employee" : record.adminEdited ? "Admin edited (original source unavailable)" : "Not available"}</b></div>
    </div>
    {record.adminEdited && <section className="admin-section-gap"><h3>Administrator correction details</h3>{error && <p className="admin-form-error" role="alert">{error}</p>}{history.length ? <div className="admin-attendance-audit-list">{history.map(item => <article key={item._id}><div><b>{item.action === "manual_created" ? "Admin manually marked attendance" : "Attendance correction"} · {item.adminName || "Administrator"} ({item.adminRole || "Admin role unavailable"})</b><time>{item.modifiedAt ? `${formatDateDMY(item.modifiedAt)} · ${new Date(item.modifiedAt).toLocaleTimeString("en-US", { hour: "2-digit", minute: "2-digit", hour12: true })}` : "Modification time unavailable"}</time></div><ul>{(item.changedFields || []).map(field => <li key={field}><b>{fieldLabel(field)}:</b> {fieldValue(field, item.previousValues?.[field])} → {fieldValue(field, item.updatedValues?.[field])}</li>)}</ul><p><b>Reason:</b> {item.reason || "Not recorded"}</p></article>)}</div> : !error && <p className="admin-empty-inline">No administrator correction details are available.</p>}</section>}
  </Modal>;
}

import Modal from "../../common/Modal/Modal.jsx";
import { formatDateDMY } from "../../../utils/dateUtils.js";
import { formatTime12Hour } from "../../../utils/timeFormat.js";

const labels = { status: "Attendance status", checkIn: "Check-in", checkOut: "Check-out", checkInAt: "Check-in timestamp", checkOutAt: "Check-out timestamp", date: "Attendance date", workDate: "Attendance date", address: "Location address", location: "Location", source: "Attendance source" };
function displayValue(field, value) {
  if (value == null || value === "") return "Not available";
  if (field === "checkIn" || field === "checkOut") return formatTime12Hour(value) || "Not available";
  if (field === "date" || field === "workDate") return formatDateDMY(value);
  if (field === "checkInAt" || field === "checkOutAt") {
    const date = new Date(value);
    return Number.isFinite(date.valueOf()) ? `${formatDateDMY(date)} ${date.toLocaleTimeString("en-US", { hour: "2-digit", minute: "2-digit", hour12: true })}` : "Not available";
  }
  if (field === "location" || field === "address") return typeof value === "object" ? value.address || "Location updated" : String(value);
  return typeof value === "object" ? "Updated" : String(value);
}

export default function AttendanceAuditDetails({ item, onClose }) {
  const fields = item.changedFields?.length ? item.changedFields : Object.keys(item.previousValues || {}).filter(field => JSON.stringify(item.previousValues?.[field]) !== JSON.stringify(item.updatedValues?.[field]));
  return <Modal title="Attendance audit details" onClose={onClose} wide>
    <div className="admin-detail-grid">
      <div><small>Employee</small><b>{item.employeeName || "Name unavailable"} · {item.employeeId || "ID unavailable"}</b></div>
      <div><small>Administrator</small><b>{item.adminName || "Name unavailable"} · {item.adminEmployeeId || item.adminId || "ID unavailable"}</b></div>
      <div><small>Admin role</small><b>{item.adminRole || "Role unavailable"}</b></div>
      <div><small>Attendance date</small><b>{formatDateDMY(item.workDate || item.previousValues?.date)}</b></div>
      <div><small>Action performed</small><b>{item.action === "manual_created" ? "Admin manually marked attendance" : "Attendance correction"}</b></div>
      <div><small>Modified on</small><b>{item.modifiedAt ? `${formatDateDMY(item.modifiedAt)} ${new Date(item.modifiedAt).toLocaleTimeString("en-US", { hour: "2-digit", minute: "2-digit", second: "2-digit", hour12: true })}` : "Not available"}</b></div>
      <div className="admin-attendance-audit-detail-reason"><small>Reason</small><b>{item.reason || "Not recorded"}</b></div>
    </div>
    <section className="admin-section-gap"><h3>Changed fields</h3>{fields.length ? <div className="admin-table-wrap"><table className="admin-table admin-audit-detail-table"><thead><tr><th>Field</th><th>Previous value</th><th>New value</th></tr></thead><tbody>{fields.map(field => <tr key={field}><td>{labels[field] || "Other attendance field"}</td><td>{displayValue(field, item.previousValues?.[field])}</td><td>{displayValue(field, item.updatedValues?.[field])}</td></tr>)}</tbody></table></div> : <p>No field-level change details were recorded.</p>}</section>
  </Modal>;
}

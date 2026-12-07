import { useEffect, useState } from "react";
import Modal from "../../common/Modal/Modal.jsx";
import StatusBadge from "../../common/StatusBadge/StatusBadge.jsx";
import { adminApi } from "../../../services/api.js";
import { formatDate } from "../../../utils/dateUtils.js";
import { formatTime12Hour } from "../../../utils/timeFormat.js";

export default function AttendanceRecordDetails({ record, onClose }) {
  const [history, setHistory] = useState([]);
  const [error, setError] = useState("");
  useEffect(() => { let active = true; adminApi.getAttendanceCorrections(record.id).then(data => { if (active) setHistory(Array.isArray(data) ? data : []); }).catch(reason => { if (active) setError(reason.message || "Correction history could not be loaded."); }); return () => { active = false; }; }, [record.id]);
  return <Modal title="Attendance details" onClose={onClose} wide>
    <div className="admin-detail-grid">
      <div><small>Employee</small><b>{record.employeeName} · {record.employeeId}</b></div><div><small>Date</small><b>{formatDate(record.date)}</b></div>
      <div><small>Check-in</small><b>{formatTime12Hour(record.checkIn) || "Not recorded"}</b></div><div><small>Check-out</small><b>{formatTime12Hour(record.checkOut) || "Pending"}</b></div>
      <div><small>Working hours</small><b>{record.incompleteCheckout ? "Pending" : record.workingHours || "Not calculated"}</b></div><div><small>Attendance classification</small><StatusBadge>{record.status}</StatusBadge></div>
      <div><small>Attendance source</small><b>{record.source === "admin_manual" ? "Admin Manual" : record.source === "employee_gps" ? "Employee GPS" : "Not applicable"}</b></div>
      <div><small>GPS</small><b>{record.gpsVerified ? `Captured (${record.gpsLocation?.accuracyMeters ?? ""} m accuracy)` : "Not captured"}</b></div>
      <div><small>Photo verification</small><b>{record.hasPhoto ? "Submitted" : "Not submitted"}</b></div>
      <div><small>Location</small><b>{record.locationAddress || "Address unavailable"}{record.locationCoordinates ? ` · GPS ${record.locationCoordinates}` : ""}</b></div>
    </div>
    <section className="admin-section-gap"><h3>Correction history</h3>{error && <p className="admin-form-error" role="alert">{error}</p>}{history.length ? <div className="admin-attendance-audit-list">{history.map(item => <article key={item._id}><div><b>{item.adminName}</b><time>{new Date(item.modifiedAt).toLocaleString()}</time></div><p>{item.reason}</p><pre>{JSON.stringify({ before: item.previousValues, after: item.updatedValues }, null, 2)}</pre></article>)}</div> : !error && <p className="admin-empty-inline">No manual corrections recorded.</p>}</section>
  </Modal>;
}

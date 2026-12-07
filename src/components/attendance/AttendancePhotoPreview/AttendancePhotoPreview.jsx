import { useEffect, useState } from "react";
import Modal from "../../common/Modal/Modal.jsx";
import StatusBadge from "../../common/StatusBadge/StatusBadge.jsx";
import { attendanceStatus } from "../../../utils/attendanceUtils.js";
import { formatDate } from "../../../utils/dateUtils.js";
import { formatTime12Hour } from "../../../utils/timeFormat.js";
import { adminApi } from "../../../services/api.js";
import "./AttendancePhotoPreview.css";

export default function AttendancePhotoPreview({ record, onClose }) {
  const [imageUrl, setImageUrl] = useState("");
  const [loading, setLoading] = useState(Boolean(record?.hasPhoto));
  const [error, setError] = useState("");

  useEffect(() => {
    if (!record?.hasPhoto) {
      setLoading(false);
      return undefined;
    }
    let active = true;
    let objectUrl = "";
    setLoading(true);
    setError("");
    setImageUrl("");
    adminApi.getAttendancePhoto(record.id).then(blob => {
      if (!active) return;
      objectUrl = URL.createObjectURL(blob);
      setImageUrl(objectUrl);
    }).catch(requestError => {
      if (active) setError(requestError.message || "The attendance photo could not be loaded.");
    }).finally(() => {
      if (active) setLoading(false);
    });
    return () => {
      active = false;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
      setImageUrl("");
    };
  }, [record]);

  return <Modal title="Attendance check-in photo" onClose={onClose} wide>
    <div className="admin-attendance-photo-meta">
      <div><span>Staff member</span><b>{record.employeeName || record.employeeId}</b></div>
      <div><span>Employee ID</span><b>{record.employeeId}</b></div>
      <div><span>Date</span><b>{formatDate(record.date)}</b></div>
      <div><span>Check-in</span><b>{formatTime12Hour(record.checkIn) || "—"}</b></div>
      <div><span>Status</span><StatusBadge>{attendanceStatus(record.checkIn)}</StatusBadge></div>
    </div>
    <div className="admin-attendance-photo-viewer">
      {loading && <p role="status">Loading attendance photo…</p>}
      {!record.hasPhoto && <p role="status">No check-in photo is attached to this attendance record.</p>}
      {error && <p className="admin-attendance-photo-error" role="alert">{error}</p>}
      {imageUrl && <img src={imageUrl} alt={`Check-in photo for ${record.employeeName || record.employeeId} on ${formatDate(record.date)}`} />}
    </div>
  </Modal>;
}

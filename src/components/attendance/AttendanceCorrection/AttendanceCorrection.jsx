import { useState } from "react";
import Modal from "../../common/Modal/Modal.jsx";
import Time12HourInput from "../../common/Time12HourInput/Time12HourInput.jsx";
import DateDmyInput from "../DateDmyInput/DateDmyInput.jsx";
import { toDateKey } from "../../../utils/dateUtils.js";
import "./AttendanceCorrection.css";

export default function AttendanceCorrection({ record, employees = [], onClose, onSave }) {
  const [employeeId, setEmployeeId] = useState("");
  const [date, setDate] = useState(record?.date || toDateKey());
  const [dateValid, setDateValid] = useState(true);
  const [checkIn, setCheckIn] = useState(record?.checkIn?.slice(0, 5) || "");
  const [checkOut, setCheckOut] = useState(record?.checkOut?.slice(0, 5) || "");
  const [status, setStatus] = useState(record?.status || "Present");
  const [address, setAddress] = useState(record?.locationAddress || "");
  const [reason, setReason] = useState("");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  async function submit(event) {
    event.preventDefault();
    if (!record && !dateValid) return setError("Enter a valid attendance date in DD-MM-YYYY format.");
    if (!reason.trim()) return setError("A correction reason is required.");
    if (!record && !employeeId) return setError("Select an employee to mark present.");
    if ((!record || ["Present", "Grace Time", "Delayed"].includes(status)) && !checkIn) return setError("Enter the employee's actual check-in time for this status.");
    setSaving(true); setError("");
    const body = record ? { reason: reason.trim() } : { employeeId, date, checkIn, checkOut, address, reason: reason.trim() };
    if (record && checkIn !== (record.checkIn?.slice(0, 5) || "")) body.checkIn = checkIn;
    if (record && checkOut !== (record.checkOut?.slice(0, 5) || "")) body.checkOut = checkOut;
    if (record && status !== record.status) body.status = status;
    if (record) {
      const location = record.gpsLocation || (record.location && typeof record.location === "object" ? record.location : null);
      if (address !== (record.locationAddress || location?.address || "")) body.address = address;
      if (Object.keys(body).length === 1) { setSaving(false); return setError("Change at least one attendance field before saving."); }
    }
    try { const result = await onSave(body); if (!result) setError("The correction could not be saved."); }
    catch (failure) { setError(failure.message || "The correction could not be saved."); }
    finally { setSaving(false); }
  }
  return <Modal title={record ? `Correct Attendance · ${record.employeeName || record.employeeId}` : "Manually mark present"} onClose={onClose} wide>
    <form className="admin-form admin-attendance-correction-form" onSubmit={submit}>
      <div className="admin-attendance-correction-grid">
        {!record && <label className="admin-field">Employee<select value={employeeId} onChange={event => setEmployeeId(event.target.value)} required><option value="">Select employee</option>{employees.filter(item => item.status !== "Inactive").map(item => <option key={item.id} value={item.employeeId}>{item.name} ({item.employeeId})</option>)}</select></label>}
        {!record && <label className="admin-field">Attendance Date<DateDmyInput ariaLabel="attendance date" value={date} onChange={next => { setDate(next); setError(""); }} onValidityChange={setDateValid} required /></label>}
        <label className="admin-field">Status<select value={record ? status : "Present"} disabled={!record} onChange={event => { const next = event.target.value; setStatus(next); if (["Absent", "Permission", "Leave"].includes(next)) { setCheckIn(""); setCheckOut(""); } }} aria-label="Attendance status"><option>Present</option><option>Grace Time</option><option>Delayed</option><option>Absent</option><option>Permission</option><option>Leave</option></select><small>Present, Grace Time and Delayed require a valid check-in time.</small></label>
        {record && <label className="admin-field">Location Address<input value={address} onChange={event => setAddress(event.target.value)} maxLength="500" /><small>GPS coordinates and photo details are retained.</small></label>}
        <label className="admin-field">Check-in<Time12HourInput value={checkIn} aria-label="Attendance check-in" required={!record || ["Present", "Grace Time", "Delayed"].includes(status)} onChange={setCheckIn} /></label>
        <label className="admin-field">Check-out (optional)<Time12HourInput value={checkOut} aria-label="Attendance check-out" onChange={setCheckOut} /></label>
        {!record && <label className="admin-field">Location Address<input value={address} onChange={event => setAddress(event.target.value)} maxLength="500" /><small>GPS location and photo are not captured.</small></label>}
        <label className="admin-field admin-field--full">Reason for Correction<textarea value={reason} onChange={event => setReason(event.target.value)} maxLength="1000" rows="4" required /></label>
      </div>
      {error && <p className="admin-form-error" role="alert">{error}</p>}
      <div className="admin-form-actions"><button type="button" className="admin-button admin-button--secondary" disabled={saving} onClick={onClose}>Cancel</button><button className="admin-button admin-button--primary" disabled={saving || (!record && !dateValid)}>{saving ? "Saving…" : record ? "Save Correction" : "Save Present Attendance"}</button></div>
    </form>
  </Modal>;
}

import { useState } from "react";
import Modal from "../../common/Modal/Modal.jsx";
import Time12HourInput from "../../common/Time12HourInput/Time12HourInput.jsx";

export default function AttendanceCorrection({ record, onClose, onSave }) {
  const [date, setDate] = useState(record.date || "");
  const [checkIn, setCheckIn] = useState(record.checkIn?.slice(0, 5) || "");
  const [checkOut, setCheckOut] = useState(record.checkOut?.slice(0, 5) || "");
  const [address, setAddress] = useState(record.locationAddress || "");
  const [reason, setReason] = useState("");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  async function submit(event) {
    event.preventDefault();
    if (!reason.trim()) return setError("A correction reason is required.");
    setSaving(true); setError("");
    const body = { reason: reason.trim() };
    if (date !== record.date) body.date = date;
    if (checkIn !== (record.checkIn?.slice(0, 5) || "")) body.checkIn = checkIn;
    if (checkOut !== (record.checkOut?.slice(0, 5) || "")) body.checkOut = checkOut;
    const location = record.gpsLocation || (record.location && typeof record.location === "object" ? record.location : null);
    if (location && address !== (location.address || "")) body.location = { ...location, address };
    if (Object.keys(body).length === 1) { setSaving(false); return setError("Change at least one attendance field before saving."); }
    try { const result = await onSave(body); if (!result) setError("The correction could not be saved."); }
    catch (failure) { setError(failure.message || "The correction could not be saved."); }
    finally { setSaving(false); }
  }
  return <Modal title={`Correct attendance · ${record.employeeName || record.employeeId}`} onClose={onClose} wide>
    <form className="admin-form" onSubmit={submit}>
      <div className="admin-form-grid">
        <label className="admin-field">Attendance date<input type="date" value={date} onChange={event => setDate(event.target.value)} required /></label>
        <label className="admin-field">Check-in<Time12HourInput value={checkIn} aria-label="Attendance check-in" onChange={setCheckIn} /></label>
        <label className="admin-field">Check-out<Time12HourInput value={checkOut} aria-label="Attendance check-out" onChange={setCheckOut} /></label>
        <label className="admin-field">Location address<input value={address} onChange={event => setAddress(event.target.value)} maxLength="500" disabled={!record.location} /><small>{record.location ? "GPS coordinates are retained." : "No GPS location was captured."}</small></label>
        <label className="admin-field admin-field--full">Reason for correction<textarea value={reason} onChange={event => setReason(event.target.value)} maxLength="1000" rows="3" required /></label>
      </div>
      {error && <p className="admin-form-error" role="alert">{error}</p>}
      <div className="admin-form-actions"><button type="button" className="admin-button admin-button--secondary" onClick={onClose}>Cancel</button><button className="admin-button admin-button--primary" disabled={saving}>{saving ? "Saving…" : "Save correction"}</button></div>
    </form>
  </Modal>;
}

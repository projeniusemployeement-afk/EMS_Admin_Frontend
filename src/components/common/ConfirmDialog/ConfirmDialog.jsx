import Modal from "../Modal/Modal.jsx";
import "./ConfirmDialog.css";
export default function ConfirmDialog({
  title = "Confirm action",
  message,
  onConfirm,
  onCancel,
  confirmLabel = "Confirm",
  danger = false,
  busy = false
}) {
  return <Modal title={title} onClose={() => { if (!busy) onCancel(); }}>
  <p className="admin-confirm-message">{message}</p>
  <div className="admin-form-actions">
    <button className="admin-button admin-button--secondary" type="button" disabled={busy} onClick={onCancel}>Cancel</button>
    <button className={`admin-button ${danger ? "admin-button--danger" : "admin-button--primary"}`} type="button" disabled={busy} aria-busy={busy} onClick={onConfirm}>{busy ? "Updating account…" : confirmLabel}</button>
  </div>
</Modal>;
}

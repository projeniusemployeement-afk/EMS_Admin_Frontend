import Modal from "../Modal/Modal.jsx";
import "./ConfirmDialog.css";
export default function ConfirmDialog({
  title = "Confirm action",
  message,
  onConfirm,
  onCancel,
  confirmLabel = "Confirm",
  danger = false
}) {
  return <Modal title={title} onClose={onCancel}>
  <p className="admin-confirm-message">{message}</p>
  <div className="admin-form-actions">
    <button className="admin-button admin-button--secondary" type="button" onClick={onCancel}>Cancel</button>
    <button className={`admin-button ${danger ? "admin-button--danger" : "admin-button--primary"}`} type="button" onClick={onConfirm}>{confirmLabel}</button>
  </div>
</Modal>;
}

import ConfirmDialog from "../../common/ConfirmDialog/ConfirmDialog.jsx";
import "./LeaveReviewModal.css";
export default function LeaveReviewModal({
  request,
  decision,
  onConfirm,
  onCancel
}) {
  if (!request) return null;
  return <ConfirmDialog title={`${decision} leave request?`} message={`${decision} ${request.employeeName}'s ${request.type} request from ${request.startDate} through ${request.endDate}.`} confirmLabel={decision} danger={decision === "Rejected"} onConfirm={onConfirm} onCancel={onCancel} />;
}

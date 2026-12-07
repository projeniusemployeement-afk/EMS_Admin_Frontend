import { useMemo, useState } from "react";
import Modal from "../../common/Modal/Modal.jsx";
import StatusBadge from "../../common/StatusBadge/StatusBadge.jsx";
import { downloadReportPdf } from "../../../utils/reportExportBrowser.js";
import { formatDate } from "../../../utils/dateUtils.js";
import { formatTime12Hour } from "../../../utils/timeFormat.js";
import "./MonthlyEmployeeAttendanceDetails.css";

const statusClass = status => ({ Present: "present", "Grace Time": "present", Delayed: "delayed", Absent: "absent", "Approved Leave": "leave", Permission: "permission", "Half-day": "half-day", Holiday: "neutral", Weekend: "neutral", "Weekly off": "neutral", "Non-working day": "neutral", "Not Configured": "neutral", "Working day": "neutral" }[status] || "neutral");

export default function MonthlyEmployeeAttendanceDetails({ employee, month, rows, onClose }) {
  const [selected, setSelected] = useState(null);
  const [exportError, setExportError] = useState("");
  const firstWeekday = new Date(`${month}-01T12:00:00Z`).getUTCDay();
  const cells = useMemo(() => [...Array(firstWeekday).fill(null), ...rows], [firstWeekday, rows]);
  async function exportEmployeeReport() {
    setExportError("");
    try {
      const columns = ["Date", "Day", "Check-in", "Check-out", "Working Hours", "Status", "Classification", "Leave / Correction details", "Deduction"];
      const daily = rows.map(row => [row.date, row.day, row.checkIn || "â€”", row.checkOut || "â€”", row.workingHours || "â€”", row.status, row.arrivalClassification || "â€”", [...(row.leaveDetails ? [`${row.leaveDetails.type}: ${row.leaveDetails.reason}`] : []), ...(row.correctionRequests || []).map(request => `Correction ${request.status}: ${request.reason}${request.reviewReason ? ` (${request.reviewReason})` : ""}`)].join("; ") || "â€”", employee.deductionDetails?.filter(item => item.date === row.date).map(item => `${item.deductedDays} day Â· ${item.reason}`).join("; ") || "â€”"]);
      await downloadReportPdf({ title: "Employee Monthly Attendance", subtitle: `${employee.employeeName} (${employee.employeeId}) Â· ${employee.department || "No department"} Â· ${month}`, columns, rows: daily, summary: [["Working days", employee.totalWorkingDays ?? "Unavailable"], ["Present", employee.presentDays], ["Approved leave", employee.approvedLeaveDays ?? "Unavailable"], ["Absent", employee.absentDays], ["Delayed", employee.delayedEntries], ["Deduction days", employee.lateEntryDeduction], ["Permission", employee.permissionDays ?? "Unavailable"], ["Half-days", employee.halfDays ?? "Unavailable"], ["Attendance", employee.attendancePercentage == null ? "Unavailable" : `${employee.attendancePercentage}%`]] }, `attendance-${employee.employeeId}-${month}.pdf`);
    } catch (error) { setExportError(error.message || "The employee report could not be created."); }
  }
  const selectedCorrection = selected?.correctionRequests || [];
  return <Modal title={`${employee.employeeName} Â· ${employee.employeeId} Â· ${month}`} onClose={onClose} wide>
    <div className="admin-monthly-employee-tools"><p>{employee.department || "No department"} Â· Attendance {employee.attendancePercentage == null ? "Unavailable" : `${employee.attendancePercentage}%`}</p><button className="admin-button admin-button--primary" type="button" onClick={exportEmployeeReport}>Download employee report PDF</button></div>
    <div className="admin-monthly-kpis"><span>Working days <b>{employee.totalWorkingDays ?? "Unavailable"}</b></span><span>Present <b>{employee.presentDays}</b></span><span>Leave <b>{employee.approvedLeaveDays ?? "Unavailable"}</b></span><span>Absent <b>{employee.absentDays}</b></span><span>Delayed <b>{employee.delayedEntries}</b></span><span>Deduction <b>{employee.lateEntryDeduction} day(s)</b></span><span>Permission <b>{employee.permissionDays ?? "Unavailable"}</b></span><span>Half-days <b>{employee.halfDays ?? "Unavailable"}</b></span></div>
    {exportError && <p className="admin-form-error" role="alert">{exportError}</p>}
    <div className="admin-monthly-calendar" role="grid" aria-label={`${month} attendance calendar`}>
      {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map(day => <b key={day} className="admin-monthly-calendar-weekday">{day}</b>)}
      {cells.map((row, index) => row ? <button type="button" role="gridcell" key={row.date} className={`admin-monthly-calendar-day admin-monthly-calendar-day--${statusClass(row.status)} ${selected?.date === row.date ? "is-selected" : ""}`} onClick={() => setSelected(row)} aria-label={`${formatDate(row.date)} ${row.status}`}><span>{Number(row.date.slice(-2))}</span><small>{row.status === "Grace Time" || row.status === "Delayed" ? row.status : row.status === "Approved Leave" ? "Leave" : row.status}</small></button> : <span key={`blank-${index}`} className="admin-monthly-calendar-empty" />)}
    </div>
    <div className="admin-monthly-calendar-legend">{[["present", "Present"], ["delayed", "Delayed"], ["absent", "Absent"], ["leave", "Leave"], ["permission", "Permission"], ["half-day", "Half-day"], ["neutral", "Holiday / Weekly off"]].map(([tone, label]) => <span key={label}><i className={`admin-monthly-legend-dot admin-monthly-legend-dot--${tone}`} />{label}</span>)}</div>
    {selected && <section className="admin-monthly-selected-day"><h3>{formatDate(selected.date)} Â· {selected.day}</h3><div className="admin-detail-grid"><div><small>Check-in</small><b>{formatTime12Hour(selected.checkIn) || "Not recorded"}</b></div><div><small>Check-out</small><b>{formatTime12Hour(selected.checkOut) || (selected.incompleteCheckout ? "Pending" : "Not recorded")}</b></div><div><small>Working hours</small><b>{selected.workingHours || "â€”"}</b></div><div><small>Status / classification</small><StatusBadge>{selected.arrivalClassification || selected.status}</StatusBadge></div><div><small>GPS</small><b>{selected.gpsCaptured ? "Captured" : "Not captured"}</b></div><div><small>Photo</small><b>{selected.hasPhoto ? "Submitted" : "Not submitted"}</b></div><div><small>Attendance source</small><b>{selected.source === "employee_gps" ? "Employee GPS" : selected.source === "admin_manual" ? "Admin Manual" : "â€”"}</b></div></div>
      {selected.leaveDetails && <p><b>Approved leave:</b> {selected.leaveDetails.type} Â· {selected.leaveDetails.reason}</p>}
      <p><b>Permission details:</b> {selected.status === "Permission" ? "Approved permission record" : "No permission workflow is available in the current system."}</p><p><b>Half-day details:</b> {selected.status === "Half-day" ? "Half-day attendance" : "No half-day policy or record is available in the current system."}</p>
      {selectedCorrection.length > 0 && <div><b>Attendance correction requests</b>{selectedCorrection.map(item => <p key={item.id}>{item.status}: {item.reason}{item.reviewReason ? ` Â· ${item.reviewReason}` : ""}{item.reviewerName ? ` Â· Reviewed by ${item.reviewerName}` : ""}</p>)}</div>}
      {employee.deductionDetails?.filter(item => item.date === selected.date).map((item, index) => <p key={index}><b>Deduction:</b> {item.deductedDays} day Â· {item.reason} Â· {item.calculationBasis}</p>)}
    </section>}
    <section className="admin-monthly-deduction-history"><h3>Calculated deduction history</h3>{employee.deductionDetails?.length ? <div className="admin-table-wrap"><table className="admin-table"><thead><tr><th>Attendance date</th><th>Delayed check-in</th><th>Reason</th><th>Deducted days</th><th>Calculation basis</th></tr></thead><tbody>{employee.deductionDetails.map((item,index) => <tr key={`${item.date}-${index}`}><td>{item.date}</td><td>{formatTime12Hour(item.checkIn) || "—"}</td><td>{item.reason}</td><td>{item.deductedDays}</td><td>{item.calculationBasis}</td></tr>)}</tbody></table></div> : <p>No deductions under the established monthly rule.</p>}<small>Deductions are recalculated from this monthâ€™s delayed attendance; there is no separate persisted payroll deduction history.</small></section>
    <section className="admin-monthly-correction-counts"><h3>Attendance correction requests for {month}</h3><p>Pending: {employee.correctionCounts?.Pending ?? 0} Â· Approved: {employee.correctionCounts?.Approved ?? 0} Â· Rejected: {employee.correctionCounts?.Rejected ?? 0}</p></section>
    <section className="admin-monthly-daily-list"><h3>Daily attendance details</h3><div className="admin-table-wrap"><table className="admin-table"><thead><tr><th>Date</th><th>Check-in</th><th>Check-out</th><th>Working hours</th><th>Status</th><th>Corrections</th></tr></thead><tbody>{rows.map(row => <tr key={row.date}><td>{row.date}</td><td>{formatTime12Hour(row.checkIn) || "â€”"}</td><td>{formatTime12Hour(row.checkOut) || (row.incompleteCheckout ? "Pending" : "â€”")}</td><td>{row.workingHours || "â€”"}</td><td>{row.arrivalClassification || row.status}</td><td>{row.correctionRequests?.map(item => `${item.status}${item.reviewReason ? `: ${item.reviewReason}` : ""}`).join("; ") || "â€”"}</td></tr>)}</tbody></table></div></section>
  </Modal>;
}





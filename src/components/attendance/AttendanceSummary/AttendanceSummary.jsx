import { summarizeAttendance } from "../../../utils/attendanceUtils.js";
import "./AttendanceSummary.css";
export default function AttendanceSummary({
  records = []
}) {
  const summary = summarizeAttendance(records);
  return <div className="admin-metric-grid">{[["Present", summary.present], ["Grace time", summary.grace], ["Delayed", summary.delayed], ["Penalty units", summary.penalty.toFixed(1)]].map(([label, value]) =>
  <div className="admin-metric" key={label}>
    <span className="admin-metric-label">{label}</span>
    <b className="admin-metric-value">{value}</b>
  </div>)}</div>;
}

import { attendanceStatus, validateAttendanceRecords } from "../../../utils/attendanceUtils.js";
import "./AttendanceOverview.css";
export default function AttendanceOverview({
  records = []
}) {
  const valid = validateAttendanceRecords(records);
  const total = valid.length || 1;
  const counts = {
    Present: valid.filter(x => attendanceStatus(x.checkIn) === "Present").length,
    "Grace time": valid.filter(x => attendanceStatus(x.checkIn) === "Grace Time").length,
    Delayed: valid.filter(x => attendanceStatus(x.checkIn) === "Delayed").length
  };
  return <section className="admin-card">
  <div className="admin-card-header">
    <h2>Attendance overview</h2>
  </div>
  <div className="admin-card-body admin-attendance-bars">{Object.entries(counts).map(([name, value]) =>
    <div className="admin-attendance-bar-row" key={name}>
      <span>{name}</span>
      <div className="admin-bar-track">
        <i className={`admin-bar--${name.toLowerCase().replace(" ", "-")} admin-bar-w${Math.round(value / total * 10) * 10}`} />
      </div>
      <b>{value}</b>
    </div>)}</div>
</section>;
}

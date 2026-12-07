import { attendanceStatus } from "../../../utils/attendanceUtils.js";
import { formatDate } from "../../../utils/dateUtils.js";
import { formatTime12Hour } from "../../../utils/timeFormat.js";
import StatusBadge from "../../common/StatusBadge/StatusBadge.jsx";
import EmptyState from "../../common/EmptyState/EmptyState.jsx";
import "./AttendanceTable.css";
export default function AttendanceTable({
  records = [],
  employees = []
}) {
  if (!records.length) return <EmptyState title="No attendance records" />;
  return <div className="admin-table-wrap admin-attendance-table">
  <table className="admin-table">
    <thead>
      <tr>
        <th>Date</th>
        <th>Employee</th>
        <th>Check-in</th>
        <th>Check-out</th>
        <th>Location</th>
        <th>Status</th>
      </tr>
    </thead>
    <tbody>{records.map(record =>
      <tr key={record.id}>
        <td>{formatDate(record.date)}</td>
        <td>{employees.find(item => item.id === record.employeeId)?.name ?? record.employeeId}</td>
        <td>{formatTime12Hour(record.checkIn) || "—"}</td>
        <td>{formatTime12Hour(record.checkOut) || "—"}</td>
        <td>{record.location || "—"}</td>
        <td>
          <StatusBadge>{attendanceStatus(record.checkIn)}</StatusBadge>
        </td>
      </tr>)}</tbody>
  </table>
</div>;
}

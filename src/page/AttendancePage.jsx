import { useMemo, useState } from "react";
import PageHeader from "../components/common/PageHeader/PageHeader.jsx";
import { attendanceStatus, summarizeAttendance, validateAttendanceRecords } from "../utils/attendanceUtils.js";
import { formatDate, toMonthKey } from "../utils/dateUtils.js";
import StatusBadge from "../components/common/StatusBadge/StatusBadge.jsx";
import EmptyState from "../components/common/EmptyState/EmptyState.jsx";
import SearchBar from "../components/common/SearchBar/SearchBar.jsx";
import AttendancePhotoPreview from "../components/attendance/AttendancePhotoPreview/AttendancePhotoPreview.jsx";
export default function AttendancePage({
  attendance,
  employees,
  attendanceLoading = false
}) {
  const query = new URLSearchParams(window.location.search);
  const selectedDate = query.get("date") || "";
  const [month, setMonth] = useState(() => selectedDate.slice(0, 7) || toMonthKey());
  const [employeeId, setEmployeeId] = useState("All employees");
  const [department, setDepartment] = useState("All departments");
  const [status, setStatus] = useState(() => query.get("status") || "All statuses");
  const checkoutFilter = query.get("checkout") || "";
  const onTimeFilter = query.get("ontime") === "true";
  const [search, setSearch] = useState("");
  const [photoRecord, setPhotoRecord] = useState(null);
  const valid = useMemo(() => validateAttendanceRecords(attendance), [attendance]);
  const monthRecords = valid.filter(item => item.date.startsWith(month));
  const filtered = valid.filter(item => {
    const person = employees.find(employee => employee.id === item.employeeId);
    const recordStatus = item.status || attendanceStatus(item.checkIn);
    return item.date.startsWith(month) && (!selectedDate || item.date === selectedDate) && (!checkoutFilter || (checkoutFilter === "incomplete" && !item.checkOut)) && (!onTimeFilter || ["Present", "Grace Time"].includes(recordStatus)) && (employeeId === "All employees" || item.employeeId === employeeId) && (department === "All departments" || (person?.department || item.department) === department) && (status === "All statuses" || recordStatus === status) && `${person?.name ?? item.employeeName ?? ""} ${item.employeeId}`.toLowerCase().includes(search.toLowerCase());
  }).sort((a, b) => b.date.localeCompare(a.date) || a.employeeId.localeCompare(b.employeeId));
  const summary = summarizeAttendance(employeeId === "All employees" ? monthRecords : monthRecords.filter(item => item.employeeId === employeeId));
  return <>
  <PageHeader title="Attendance" description="Review daily check-in, checkout and arrival classifications." />
  <div className="admin-metric-grid">
    <div className="admin-metric">
      <span className="admin-metric-label">Attendance records</span>
      <b className="admin-metric-value">{summary.total}</b>
      <small className="admin-metric-note">Selected month</small>
    </div>
    <div className="admin-metric">
      <span className="admin-metric-label">Present</span>
      <b className="admin-metric-value">{summary.present}</b>
      <small className="admin-metric-note">Before 10:30 AM</small>
    </div>
    <div className="admin-metric">
      <span className="admin-metric-label">Grace time</span>
      <b className="admin-metric-value">{summary.grace}</b>
      <small className="admin-metric-note">10:30–10:35 AM inclusive</small>
    </div>
    <div className="admin-metric">
      <span className="admin-metric-label">Delayed</span>
      <b className="admin-metric-value">{summary.delayed}</b>
      <small className="admin-metric-note">Delayed check-ins in the selected month</small>
    </div>
  </div>
  <div className="admin-card">
    <div className="admin-card-header">
      <div>
        <h2>Attendance records</h2>
        <p>Status is calculated from check-in time.</p>
      </div>
    </div>
    <div className="admin-card-body">
      <div className="admin-toolbar">
        <label className="admin-field admin-month-field">Month<input type="month" value={month} onChange={event => setMonth(event.target.value)} />
        </label>
        <SearchBar value={search} onChange={setSearch} placeholder="Search employee" />
        <select className="admin-filter-select" value={department} onChange={event => setDepartment(event.target.value)}>
          <option>All departments</option>{[...new Set([...employees.map(item => item.department), ...attendance.map(item => item.department)].filter(Boolean))].map(item =>
          <option key={item}>{item}</option>)}</select>
        <select className="admin-filter-select" value={employeeId} onChange={event => setEmployeeId(event.target.value)}>
          <option>All employees</option>{employees.map(item =>
          <option key={item.id} value={item.id}>{item.name}</option>)}</select>
        <select className="admin-filter-select" value={status} onChange={event => setStatus(event.target.value)}>
          <option>All statuses</option>{["Present", "Grace Time", "Delayed", "Absent", "Leave"].map(item =>
          <option key={item}>{item}</option>)}</select>
      </div>{attendanceLoading ? <p className="admin-empty-inline" role="status">Refreshing attendance records…</p> : filtered.length ? <div className="admin-table-wrap">
        <table className="admin-table">
          <thead>
            <tr>
              <th>Date</th>
              <th>Employee</th>
              <th>Check-in</th>
              <th>Check-out</th>
              <th>Location</th>
              <th>Status</th>
              <th>Photo</th>
            </tr>
          </thead>
          <tbody>{filtered.map(item => {
                const person = employees.find(employee => employee.id === item.employeeId);
                            return <tr key={item.id}>
              <td>{formatDate(item.date)}</td>
              <td>
                <span className="admin-table-primary">{person?.name ?? item.employeeName ?? item.employeeId}</span>
                <span className="admin-table-secondary">{item.employeeId}{item.employeeLinkMissing ? " · Employee profile link unavailable" : ""}</span>
              </td>
              <td>{item.checkIn}</td>
              <td>{item.checkOut || "—"}</td>
              <td>{item.locationAddress ? <><span className="admin-table-primary">{item.locationAddress}</span>{item.locationCoordinates && <span className="admin-table-secondary">GPS: {item.locationCoordinates}</span>}</> : item.locationCoordinates ? <><span className="admin-table-primary">Address unavailable</span><span className="admin-table-secondary">GPS: {item.locationCoordinates}</span></> : item.location || "—"}</td>
              <td>
                <StatusBadge>{item.status || attendanceStatus(item.checkIn)}</StatusBadge>
              </td>
              <td><button type="button" className="admin-button admin-button--secondary" onClick={() => setPhotoRecord({ ...item, employeeName: person?.name ?? item.employeeName })}>View photo</button></td>
            </tr>;
                        })}</tbody>
        </table>
      </div> : <EmptyState title="No attendance records" description="There are no records for the selected filters." />}</div>
  </div>
  {photoRecord && <AttendancePhotoPreview record={photoRecord} onClose={() => setPhotoRecord(null)} />}
</>;
}

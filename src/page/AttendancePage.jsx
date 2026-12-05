import { useEffect, useMemo, useState } from "react";
import PageHeader from "../components/common/PageHeader/PageHeader.jsx";
import { attendanceStatus, filterAttendanceRecords, summarizeAttendance, validateAttendanceRecords } from "../utils/attendanceUtils.js";
import { formatDate, toDateKey, toMonthKey } from "../utils/dateUtils.js";
import StatusBadge from "../components/common/StatusBadge/StatusBadge.jsx";
import EmptyState from "../components/common/EmptyState/EmptyState.jsx";
import SearchBar from "../components/common/SearchBar/SearchBar.jsx";
import AttendancePhotoPreview from "../components/attendance/AttendancePhotoPreview/AttendancePhotoPreview.jsx";
import { adminApi } from "../services/api.js";
const normalizeRangeAttendance = item => {
  const coordinates = typeof item.location === "string" ? item.location : "";
  const location = item.location && typeof item.location === "object" ? item.location : {};
  const hasCoordinates = typeof location.latitude === "number" && typeof location.longitude === "number";
  const coordinateText = hasCoordinates ? `${location.latitude}, ${location.longitude}` : coordinates.match(/^\s*(-?\d+(?:\.\d+)?)\s*,\s*(-?\d+(?:\.\d+)?)\s*$/)?.slice(1).join(", ") || "";
  const address = typeof location.address === "string" ? location.address.trim() : coordinateText ? "" : coordinates.trim();
  return {
    ...item,
    employeeId: item.employeeId?.toUpperCase(),
    checkIn: item.checkIn || item.checkin,
    checkOut: item.checkOut || item.checkout,
    location: address || coordinateText,
    locationAddress: address,
    locationCoordinates: coordinateText
  };
};
export default function AttendancePage({
  attendance = [],
  employees,
  attendanceLoading = false
}) {
  const query = new URLSearchParams(window.location.search);
  const [range, setRange] = useState(() => {
    const now = new Date();
    return { from: `${toMonthKey(now)}-01`, to: toDateKey(new Date(now.getFullYear(), now.getMonth() + 1, 0)) };
  });
  const [period, setPeriod] = useState("This Month");
  const [rangeAttendance, setRangeAttendance] = useState([]);
  const [rangeLoading, setRangeLoading] = useState(true);
  const [rangeError, setRangeError] = useState("");
  const [employeeId, setEmployeeId] = useState("All employees");
  const [department, setDepartment] = useState("All departments");
  const [status, setStatus] = useState(() => query.get("status") || "All statuses");
  const checkoutFilter = query.get("checkout") || "";
  const onTimeFilter = query.get("ontime") === "true";
  const [search, setSearch] = useState("");
  const [photoRecord, setPhotoRecord] = useState(null);
  useEffect(() => {
    let active = true;
    const params = new URLSearchParams({ from: range.from, to: range.to });
    setRangeLoading(true);
    setRangeError("");
    adminApi.getAll(`/attendance/organization?${params}`)
      .then(records => { if (active) setRangeAttendance(records.map(normalizeRangeAttendance)); })
      .catch(error => { if (active) { setRangeAttendance([]); setRangeError(error.message || "Attendance records could not be loaded."); } })
      .finally(() => { if (active) setRangeLoading(false); });
    return () => { active = false; };
  }, [range.from, range.to]);
  const valid = useMemo(() => validateAttendanceRecords(rangeAttendance), [rangeAttendance]);
  const filtered = filterAttendanceRecords(valid, { employees, employeeId, department, status, search, checkout: checkoutFilter, onTime: onTimeFilter });
  const summary = summarizeAttendance(filtered);
  const selectPeriod = value => {
    setPeriod(value);
    if (value === "Custom Range") return;
    const today = new Date();
    let start, end;
    if (value === "This Month") {
      start = new Date(today.getFullYear(), today.getMonth(), 1);
      end = new Date(today.getFullYear(), today.getMonth() + 1, 0);
    } else if (value === "Last Month") {
      start = new Date(today.getFullYear(), today.getMonth() - 1, 1);
      end = new Date(today.getFullYear(), today.getMonth(), 0);
    } else {
      end = new Date(today.getFullYear(), today.getMonth(), today.getDate());
      start = new Date(today.getFullYear(), today.getMonth(), today.getDate() - 6);
    }
    setRange({ from: toDateKey(start), to: toDateKey(end) });
  };
  return <>
  <PageHeader title="Attendance" description="Review daily check-in, checkout and arrival classifications." />
  <div className="admin-metric-grid">
    <div className="admin-metric">
      <span className="admin-metric-label">Total Attendance Records</span>
      <b className="admin-metric-value">{summary.total}</b>
      <small className="admin-metric-note">For the selected date range</small>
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
      <small className="admin-metric-note">Delayed check-ins in the selected range</small>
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
        <div className="admin-attendance-range">
          <label className="admin-field">From Date<input type="date" max={range.to} value={range.from} onChange={event => { const from = event.target.value; setPeriod("Custom Range"); setRange(current => ({ from, to: current.to < from ? from : current.to })); }} /></label>
          <label className="admin-field">To Date<input type="date" min={range.from} value={range.to} onChange={event => { const to = event.target.value; setPeriod("Custom Range"); setRange(current => ({ from: current.from > to ? to : current.from, to })); }} /></label>
        </div>
        <label className="admin-field admin-attendance-period">Period<select value={period} onChange={event => selectPeriod(event.target.value)}><option>This Month</option><option>Last Month</option><option>Last 7 Days</option><option>Custom Range</option></select></label>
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
      </div>{(attendanceLoading || rangeLoading) ? <p className="admin-empty-inline" role="status">Refreshing attendance records…</p> : rangeError ? <p className="admin-form-error" role="alert">{rangeError}</p> : filtered.length ? <div className="admin-table-wrap">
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

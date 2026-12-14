import { isDateKey } from "./dateUtils.js";
export function parseTime(value) {
  if (typeof value !== "string") return null;
  const match = value.trim().match(/^(1[0-2]|0?[1-9]):([0-5]\d)(?::([0-5]\d))?\s*(AM|PM)$/i);
  if (match) return (Number(match[1]) % 12 + (match[4].toUpperCase() === "PM" ? 12 : 0)) * 3600 + Number(match[2]) * 60 + Number(match[3] || 0);
  const time24 = value.trim().match(/^([01]\d|2[0-3]):([0-5]\d)(?::([0-5]\d))?$/);
  if (!time24) return null;
  return Number(time24[1]) * 3600 + Number(time24[2]) * 60 + Number(time24[3] || 0);
}
export function attendanceStatus(checkIn) {
  const seconds = parseTime(checkIn);
  if (seconds === null) return "Unknown";
  if (seconds < 10 * 3600 + 30 * 60) return "Present";
  if (seconds <= 10 * 3600 + 35 * 60) return "Grace Time";
  return "Delayed";
}
export function monthlyPenalty(delayedArrivals) {
  return Math.floor(Math.max(0, Number(delayedArrivals) || 0) / 2) * 0.5;
}
export function penaltyForRecords(records) {
  const monthlyCounts = new Map();
  validateAttendanceRecords(records).forEach(record => {
    if (record.status !== "Delayed") return;
    const employeeMonth = `${record.employeeId}:${record.date.slice(0, 7)}`;
    monthlyCounts.set(employeeMonth, (monthlyCounts.get(employeeMonth) ?? 0) + 1);
  });
  return [...monthlyCounts.values()].reduce((sum, count) => sum + monthlyPenalty(count), 0);
}
export function validateAttendanceRecords(records) {
  if (!Array.isArray(records)) return [];
  const unique = new Map();
  records.forEach(record => {
    if (!record || typeof record !== "object" || !isDateKey(record.date) || typeof record.employeeId !== "string" || !record.employeeId.trim() || (parseTime(record.checkIn) === null && !["Absent", "Leave", "Permission", "Half-day"].includes(record.status))) return;
    const key = `${record.employeeId}:${record.date}`;
    const incompleteCheckout = record.incompleteCheckout ?? Boolean(record.checkIn && !record.checkOut);
    const clean = {
      ...record,
      id: typeof record.id === "string" && record.id ? record.id : `attendance-${record.employeeId}-${record.date}`,
      checkOut: typeof record.checkOut === "string" && (!record.checkOut.trim() || parseTime(record.checkOut) !== null) ? record.checkOut : "",
      location: typeof record.location === "string" ? record.location : "",
      locationAddress: typeof record.locationAddress === "string" ? record.locationAddress : "",
      locationCoordinates: typeof record.locationCoordinates === "string" ? record.locationCoordinates : "",
      status: record.status && ["Present", "Grace Time", "Delayed", "Absent", "Leave", "Permission", "Half-day"].includes(record.status) ? record.status : attendanceStatus(record.checkIn),
      workingHours: record.workingHours || (incompleteCheckout ? "Pending" : record.checkIn && record.checkOut ? workingHoursBetween(record.checkIn, record.checkOut) : ""),
      incompleteCheckout,
      source: record.source || ""
    };
    const prior = unique.get(key);
    if (!prior) unique.set(key, clean);else unique.set(key, {
      ...clean,
      ...prior,
      checkOut: prior.checkOut || clean.checkOut,
      location: prior.location || clean.location,
      locationAddress: prior.locationAddress || clean.locationAddress,
      locationCoordinates: prior.locationCoordinates || clean.locationCoordinates
    });
  });
  return [...unique.values()];
}
export function filterAttendanceRecords(records, { month, date = "", employees = [], employeeId = "All employees", department = "All departments", employeeType = "All employee types", status = "All statuses", search = "", checkout = "", onTime = false } = {}) {
  const valid = validateAttendanceRecords(records);
  const people = new Map(employees.map(person => [person.id, person]));
  const normalizedSearch = search.toLowerCase();
  return valid.filter(item => {
    const person = people.get(item.employeeId);
    const recordStatus = item.status || attendanceStatus(item.checkIn);
    const type = person?.employeeType || person?.employmentType || person?.type || item.employeeType || item.employmentType || item.type || "";
    const statusMatches = status === "All statuses" || (status === "Present" ? ["Present", "Grace Time", "Delayed"].includes(recordStatus) : status === "Delayed" ? recordStatus === "Delayed" : recordStatus === status);
    const searchable = `${person?.name ?? item.employeeName ?? ""} ${item.employeeId} ${person?.department ?? item.department ?? ""}`.toLowerCase();
    return (!month || item.date.startsWith(month)) && (!date || item.date === date) && (!checkout || (checkout === "incomplete" && !item.checkOut)) && (!onTime || ["Present", "Grace Time"].includes(recordStatus)) && (employeeId === "All employees" || item.employeeId === employeeId) && (department === "All departments" || (person?.department || item.department) === department) && (employeeType === "All employee types" || type === employeeType) && statusMatches && searchable.includes(normalizedSearch);
  }).sort((a, b) => b.date.localeCompare(a.date) || a.employeeId.localeCompare(b.employeeId));
}
export function summarizeAttendance(records) {
  const valid = validateAttendanceRecords(records);
  const present = valid.filter(record => ["Present", "Grace Time", "Delayed"].includes(record.status)).length;
  const delayed = valid.filter(record => record.status === "Delayed").length;
  const grace = valid.filter(record => record.status === "Grace Time").length;
  const absent = valid.filter(record => record.status === "Absent").length;
  const leave = valid.filter(record => record.status === "Leave").length;
  const permission = valid.filter(record => record.status === "Permission").length;
  const missingCheckout = valid.filter(record => record.incompleteCheckout).length;
  const total = valid.length;
  return {
    total,
    present,
    delayed,
    grace,
    absent,
    leave,
    permission,
    missingCheckout,
    percentage: total ? Math.round(present / total * 100) : 0,
    penalty: penaltyForRecords(valid)
  };
}

export function workingHoursBetween(checkIn, checkOut) {
  const start = parseTime(checkIn);
  const end = parseTime(checkOut);
  if (start === null || end === null || end < start) return "Pending";
  const minutes = Math.floor((end - start) / 60);
  return `${Math.floor(minutes / 60)}h ${String(minutes % 60).padStart(2, "0")}m`;
}

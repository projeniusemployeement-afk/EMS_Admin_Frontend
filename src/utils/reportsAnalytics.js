import { attendanceStatus, parseTime, validateAttendanceRecords } from "./attendanceUtils.js";
import { formatDate, isDateKey } from "./dateUtils.js";

export const REPORT_GRANULARITIES = ["Daily", "Weekly", "Monthly"];

export function filterReportRecords(records, employees, filters) {
  if (!isDateKey(filters.from) || !isDateKey(filters.to) || filters.from > filters.to) return [];
  const employeeById = new Map(employees.map((employee) => [employee.id, employee]));
  return validateAttendanceRecords(records).filter((record) => {
    if (record.date < filters.from || record.date > filters.to) return false;
    if (filters.employeeId && record.employeeId !== filters.employeeId) return false;
    const employee = employeeById.get(record.employeeId);
    if (filters.department && employee?.department !== filters.department) return false;
    return true;
  }).map((record) => ({ ...record, employee: employeeById.get(record.employeeId) ?? null }));
}

function weekStart(dateKey) {
  const date = new Date(`${dateKey}T12:00:00`);
  date.setDate(date.getDate() - (date.getDay() + 6) % 7);
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

function bucketFor(date, granularity) {
  if (granularity === "Weekly") return weekStart(date);
  if (granularity === "Monthly") return date.slice(0, 7);
  return date;
}

export function summarizeReportRecords(records) {
  const summary = { total: records.length, present: 0, grace: 0, delayed: 0, incompleteCheckouts: 0 };
  for (const record of records) {
    const status = attendanceStatus(record.checkIn);
    if (status === "Present") summary.present += 1;
    if (status === "Grace Time") summary.grace += 1;
    if (status === "Delayed") summary.delayed += 1;
    if (!record.checkOut) summary.incompleteCheckouts += 1;
  }
  summary.onTimeRate = summary.total ? Math.round((summary.present + summary.grace) / summary.total * 100) : null;
  // Absence counts are shown from persisted Absent records; missing entries are not inferred here.
  summary.absent = null;
  return summary;
}

export function aggregateAttendanceTrend(records, granularity = "Daily") {
  const buckets = new Map();
  for (const record of records) {
    const key = bucketFor(record.date, granularity);
    if (!buckets.has(key)) buckets.set(key, { key, present: 0, grace: 0, delayed: 0, total: 0 });
    const bucket = buckets.get(key);
    const status = attendanceStatus(record.checkIn);
    if (status === "Present") bucket.present += 1;
    else if (status === "Grace Time") bucket.grace += 1;
    else if (status === "Delayed") bucket.delayed += 1;
    bucket.total += 1;
  }
  return [...buckets.values()].sort((a, b) => a.key.localeCompare(b.key)).map((bucket) => ({
    ...bucket,
    label: granularity === "Monthly" ? formatDate(`${bucket.key}-01`, { month: "short", year: "2-digit" }) : formatDate(bucket.key, { month: "short", day: "numeric" }),
    onTimeRate: Math.round((bucket.present + bucket.grace) / bucket.total * 100),
    delayedRate: Math.round(bucket.delayed / bucket.total * 100),
  }));
}

export function compareDepartments(records) {
  const departments = new Map();
  for (const record of records) {
    const department = record.employee?.department;
    if (!department) continue;
    if (!departments.has(department)) departments.set(department, { department, total: 0, onTime: 0, delayed: 0 });
    const group = departments.get(department);
    const status = attendanceStatus(record.checkIn);
    group.total += 1;
    if (status === "Present" || status === "Grace Time") group.onTime += 1;
    if (status === "Delayed") group.delayed += 1;
  }
  return [...departments.values()].map((group) => ({
    ...group,
    attendanceRate: Math.round(group.onTime / group.total * 100),
    delayedRate: Math.round(group.delayed / group.total * 100),
  })).sort((a, b) => a.department.localeCompare(b.department));
}

export function checkInTrend(records) {
  return [...records].filter((record) => parseTime(record.checkIn) !== null).sort((a, b) => a.date.localeCompare(b.date)).map((record) => ({
    date: record.date,
    label: formatDate(record.date, { month: "short", day: "numeric" }),
    seconds: parseTime(record.checkIn),
    checkIn: record.checkIn,
  }));
}

import { attendanceStatus, parseTime, validateAttendanceRecords } from "./attendanceUtils.js";
import { formatDate, isDateKey } from "./dateUtils.js";

export const REPORT_GRANULARITIES = ["Daily", "Weekly", "Monthly"];
export const DEPARTMENT_METRICS = ["Present Percentage", "Delayed Percentage", "Absent Percentage", "Average Working Hours"];
const REPORT_STATUSES = new Set(["Present", "Grace Time", "Delayed", "Absent", "Leave", "Permission", "Half-day"]);
const reportStatus = record => REPORT_STATUSES.has(record.status) ? record.status : attendanceStatus(record.checkIn);

export function filterReportEmployees(employees, { department = "", search = "" } = {}) {
  const query = String(search).trim().toLocaleLowerCase();
  return employees.filter(employee => (!department || employee.department === department) && (!query || [employee.name, employee.employeeId, employee.id, employee.department].some(value => String(value || "").toLocaleLowerCase().includes(query))));
}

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
  const summary = { total: records.length, present: 0, grace: 0, delayed: 0, absent: 0, approvedLeave: 0, permissionDays: 0, halfDays: 0, incompleteCheckouts: 0 };
  for (const record of records) {
    const status = reportStatus(record);
    if (status === "Present") summary.present += 1;
    if (status === "Grace Time") summary.grace += 1;
    if (status === "Delayed") summary.delayed += 1;
    if (status === "Absent") summary.absent += 1;
    if (status === "Leave") summary.approvedLeave += 1;
    if (status === "Permission") summary.permissionDays += 1;
    if (status === "Half-day") summary.halfDays += 1;
    if (record.incompleteCheckout ?? Boolean(record.checkIn && !record.checkOut)) summary.incompleteCheckouts += 1;
  }
  summary.attended = summary.present + summary.grace + summary.delayed + summary.halfDays;
  summary.eligibleAttendanceDays = summary.present + summary.grace + summary.delayed + summary.absent + summary.halfDays;
  summary.onTimeRate = summary.attended ? Math.round((summary.present + summary.grace) / summary.attended * 100) : null;
  return summary;
}

export function aggregateAttendanceTrend(records, granularity = "Daily") {
  const buckets = new Map();
  for (const record of records) {
    const key = bucketFor(record.date, granularity);
    if (!buckets.has(key)) buckets.set(key, { key, present: 0, grace: 0, delayed: 0, absent: 0, halfDays: 0, approvedLeave: 0, permissionDays: 0 });
    const bucket = buckets.get(key);
    const status = reportStatus(record);
    if (status === "Present") bucket.present += 1;
    else if (status === "Grace Time") bucket.grace += 1;
    else if (status === "Delayed") bucket.delayed += 1;
    else if (status === "Absent") bucket.absent += 1;
    else if (status === "Half-day") bucket.halfDays += 1;
    else if (status === "Leave") bucket.approvedLeave += 1;
    else if (status === "Permission") bucket.permissionDays += 1;
  }
  return [...buckets.values()].sort((a, b) => a.key.localeCompare(b.key)).map((bucket) => ({
    ...bucket,
    eligible: bucket.present + bucket.grace + bucket.delayed + bucket.absent + bucket.halfDays,
    attended: bucket.present + bucket.grace + bucket.delayed + bucket.halfDays,
    total: bucket.present + bucket.grace + bucket.delayed + bucket.absent + bucket.halfDays,
    label: granularity === "Monthly" ? formatDate(`${bucket.key}-01`, { month: "short", year: "2-digit" }) : formatDate(bucket.key, { month: "short", day: "numeric" }),
    onTimeRate: bucket.present + bucket.grace + bucket.delayed ? Math.round((bucket.present + bucket.grace) / (bucket.present + bucket.grace + bucket.delayed) * 100) : null,
    delayedRate: bucket.present + bucket.grace + bucket.delayed ? Math.round(bucket.delayed / (bucket.present + bucket.grace + bucket.delayed) * 100) : null,
  }));
}

export function compareDepartments(records) {
  const departments = new Map();
  for (const record of records) {
    const department = record.employee?.department;
    if (!department) continue;
    if (!departments.has(department)) departments.set(department, { department, total: 0, present: 0, grace: 0, delayed: 0, absent: 0, halfDays: 0, approvedLeave: 0, permissionDays: 0, totalWorkingHours: 0, validWorkingDurationCount: 0 });
    const group = departments.get(department);
    group.total += 1;
    const status = reportStatus(record);
    if (status === "Present") group.present += 1;
    if (status === "Grace Time") group.grace += 1;
    if (status === "Delayed") group.delayed += 1;
    if (status === "Absent") group.absent += 1;
    if (status === "Half-day") group.halfDays += 1;
    if (status === "Leave") group.approvedLeave += 1;
    if (status === "Permission") group.permissionDays += 1;
    const minutes = Number(record.workingMinutes);
    if (Number.isFinite(minutes) && minutes > 0 && minutes <= 24 * 60) { group.totalWorkingHours += minutes / 60; group.validWorkingDurationCount += 1; }
  }
  return [...departments.values()].map((group) => ({
    ...group,
    eligible: group.present + group.grace + group.delayed + group.absent + group.halfDays,
    attendedCredit: group.present + group.grace + group.delayed + group.halfDays * 0.5,
    presentPercentage: group.present + group.grace + group.delayed + group.absent + group.halfDays ? Math.round((group.present + group.grace + group.delayed + group.halfDays * 0.5) / (group.present + group.grace + group.delayed + group.absent + group.halfDays) * 1000) / 10 : null,
    delayedPercentage: group.present + group.grace + group.delayed + group.absent + group.halfDays ? Math.round(group.delayed / (group.present + group.grace + group.delayed + group.absent + group.halfDays) * 1000) / 10 : null,
    absentPercentage: group.present + group.grace + group.delayed + group.absent + group.halfDays ? Math.round(group.absent / (group.present + group.grace + group.delayed + group.absent + group.halfDays) * 1000) / 10 : null,
    averageWorkingHours: group.validWorkingDurationCount ? Math.round(group.totalWorkingHours / group.validWorkingDurationCount * 100) / 100 : null,
    attendanceRate: group.present + group.grace + group.delayed + group.absent + group.halfDays ? Math.round((group.present + group.grace + group.delayed + group.halfDays * 0.5) / (group.present + group.grace + group.delayed + group.absent + group.halfDays) * 100) : null,
    delayedRate: group.present + group.grace + group.delayed + group.absent + group.halfDays ? Math.round(group.delayed / (group.present + group.grace + group.delayed + group.absent + group.halfDays) * 100) : null,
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

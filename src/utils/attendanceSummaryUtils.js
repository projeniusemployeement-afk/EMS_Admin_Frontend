export const MONTHLY_ATTENDANCE_COLUMNS = ["Employee", "Department", "Working Days", "Present", "Leave", "Absent", "Delayed", "Deduction", "Permission", "Half-days", "Attendance"];

export function monthKeysBetween(from, to) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(from || "") || !/^\d{4}-\d{2}-\d{2}$/.test(to || "") || from > to) return [];
  const [year, startMonth] = from.slice(0, 7).split("-").map(Number);
  const [endYear, endMonth] = to.slice(0, 7).split("-").map(Number);
  const months = [];
  for (let y = year, m = startMonth; y < endYear || (y === endYear && m <= endMonth);) {
    months.push(`${y}-${String(m).padStart(2, "0")}`);
    m += 1; if (m > 12) { m = 1; y += 1; }
  }
  return months;
}
export function paginateMonthlySummaries(summaries, page, pageSize = 10) {
  const rows = Array.isArray(summaries) ? summaries : [];
  const pages = Math.max(1, Math.ceil(rows.length / pageSize));
  const currentPage = Math.min(Math.max(1, page), pages);
  return { page: currentPage, pages, rows: rows.slice((currentPage - 1) * pageSize, currentPage * pageSize) };
}

export function summaryExportRows(summaries) {
  return (summaries || []).map(item => [
    `${item.employeeName} | ${item.employeeId}`, item.department || "", item.totalWorkingDays ?? "Unavailable", item.presentDays ?? 0,
    item.approvedLeaveDays ?? "Unavailable", item.absentDays ?? 0, item.delayedEntries ?? 0, item.lateEntryDeduction ?? 0,
    item.permissionDays ?? "Unavailable", item.halfDays ?? "Unavailable", item.attendancePercentage == null ? "Unavailable" : `${item.attendancePercentage}%`
  ]);
}

export function previousMonthKey(month) {
  const [year, number] = String(month || "").split("-").map(Number);
  if (!Number.isInteger(year) || !Number.isInteger(number) || number < 1 || number > 12) return "";
  const date = new Date(Date.UTC(year, number - 2, 1));
  return `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, "0")}`;
}

export function aggregateMonthlySummary(data, employeeId = "") {
  const rows = employeeId ? [data?.summaries?.find(item => item.employeeId === employeeId)].filter(Boolean) : data?.summaries || [];
  if (!rows.length) return null;
  const add = field => rows.every(item => item[field] != null) ? rows.reduce((sum, item) => sum + (Number(item[field]) || 0), 0) : null;
  const attendanceCredit = add("attendanceCredit");
  const eligibleWorkingDays = add("eligibleWorkingDays");
  return {
    presentDays: add("presentDays"), leaveDays: add("approvedLeaveDays"), absentDays: add("absentDays"), delayedEntries: add("delayedEntries"),
    permissionDays: add("permissionDays"), halfDays: add("halfDays"), deductionDays: add("lateEntryDeduction"),
    attendancePercentage: attendanceCredit != null && eligibleWorkingDays > 0 ? Math.min(100, Math.round(attendanceCredit / eligibleWorkingDays * 100)) : null
  };
}

export function compareMonthlySummaries(currentData, previousData, employeeId = "") {
  const current = aggregateMonthlySummary(currentData, employeeId);
  const previous = aggregateMonthlySummary(previousData, employeeId);
  if (!current || !previous) return null;
  return Object.keys(current).map(key => {
    const currentValue = current[key];
    const previousValue = previous[key];
    return { key, current: currentValue, previous: previousValue, difference: currentValue == null || previousValue == null ? null : currentValue - previousValue, percentageChange: currentValue == null || previousValue == null || previousValue === 0 ? null : Math.round((currentValue - previousValue) / Math.abs(previousValue) * 100) };
  });
}

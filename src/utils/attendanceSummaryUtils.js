export const MONTHLY_ATTENDANCE_COLUMNS = ["Employee", "Department", "Working Days", "Present", "Leave", "Absent", "Delayed", "Deduction", "Permission", "Half-days", "Attendance"];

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

export function monthKeysBetween(from, to) {
  if (!from || !to || from > to) return [];
  const [startYear, startMonth] = from.split("-").map(Number);
  const [endYear, endMonth] = to.split("-").map(Number);
  if (![startYear, startMonth, endYear, endMonth].every(Number.isInteger)) return [];
  if (startMonth < 1 || startMonth > 12 || endMonth < 1 || endMonth > 12) return [];
  const result = [];
  for (let year = startYear, month = startMonth; year < endYear || (year === endYear && month <= endMonth);) {
    result.push(`${year}-${String(month).padStart(2, "0")}`);
    if (++month > 12) { year += 1; month = 1; }
  }
  return result;
}

export function summarizeAttendanceRange(monthResponses, from, to, today) {
  if (!from || !to || from > to || !Array.isArray(monthResponses)) return [];
  const people = new Map();
  for (const response of monthResponses) {
    for (const summary of response?.summaries || []) {
      if (!people.has(summary.employeeId)) people.set(summary.employeeId, { summary, rows: [], configs: [], monthlyDelayed: new Map() });
      const person = people.get(summary.employeeId);
      person.configs.push(response.configured === true);
      person.summary = summary;
    }
    for (const row of response?.records || []) {
      if (row.date < from || row.date > to) continue;
      const person = people.get(row.employeeId);
      if (!person) continue;
      person.rows.push(row);
      if (row.isWorkingDay && row.status === "Delayed") {
        const key = row.date.slice(0, 7);
        person.monthlyDelayed.set(key, (person.monthlyDelayed.get(key) || 0) + 1);
      }
    }
  }
  return [...people.values()].map(({ summary, rows, configs, monthlyDelayed }) => {
    const configured = configs.length > 0 && configs.every(Boolean);
    const actual = rows.filter(row => row.attendanceId);
    const counted = configured ? rows.filter(row => row.isWorkingDay) : actual;
    const presentDays = counted.filter(row => ["Present", "Grace Time", "Delayed"].includes(row.status)).length;
    const halfDayCount = counted.filter(row => row.status === "Half-day").length;
    const approvedLeaveDays = configured ? counted.filter(row => row.status === "Approved Leave").length : null;
    const absentDays = configured ? counted.filter(row => row.status === "Absent").length : actual.filter(row => row.status === "Absent").length;
    const elapsed = configured ? counted.filter(row => row.date <= today) : [];
    const eligibleWorkingDays = configured ? Math.max(0, elapsed.length - elapsed.filter(row => row.status === "Approved Leave").length) : null;
    const attendanceCredit = presentDays + halfDayCount * 0.5;
    const delayedEntries = counted.filter(row => row.status === "Delayed").length;
    const lateEntryDeduction = [...monthlyDelayed.values()].reduce((sum, number) => sum + Math.floor(number / 2) * 0.5, 0);
    return {
      employeeId: summary.employeeId, employeeName: summary.employeeName, department: summary.department || "",
      totalWorkingDays: configured ? counted.length : null, presentDays, approvedLeaveDays, absentDays, delayedEntries,
      lateEntryDeduction, permissionDays: null, halfDays: null,
      attendanceCredit, eligibleWorkingDays,
      attendancePercentage: eligibleWorkingDays > 0 ? Math.min(100, Math.round(attendanceCredit / eligibleWorkingDays * 100)) : null,
      missingCheckouts: actual.filter(row => row.incompleteCheckout).length
    };
  });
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

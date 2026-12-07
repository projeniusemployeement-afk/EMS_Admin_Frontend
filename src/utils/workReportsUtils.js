export const WORK_REPORT_PAGE_SIZE = 10;

export function groupWorkReports(employees = [], reports = []) {
  const reportsByEmployee = new Map();
  for (const report of reports) {
    const key = String(report.staffUserId || "");
    if (!reportsByEmployee.has(key)) reportsByEmployee.set(key, []);
    reportsByEmployee.get(key).push(report);
  }
  return employees.map(employee => {
    const employeeReports = (reportsByEmployee.get(String(employee.staffUserId || employee.id)) || []).slice().sort((a, b) => b.workDate.localeCompare(a.workDate));
    const submitted = (type) => employeeReports.filter(report => report[`${type}Update`] && report[`${type}SubmittedAt`]);
    const morning = submitted("morning");
    const evening = submitted("evening");
    const status = (list, type) => list.some(report => report[`${type}SubmissionStatus`] === "Late Submitted") ? "Late Submitted" : list.length ? "Submitted" : "Not Submitted";
    return {
      ...employee,
      reports: employeeReports,
      morningReports: morning,
      eveningReports: evening,
      latestMorning: morning[0] || null,
      latestEvening: evening[0] || null,
      morningStatus: status(morning, "morning"),
      eveningStatus: status(evening, "evening"),
      latestWorkDate: employeeReports[0]?.workDate || ""
    };
  }).sort((a, b) => String(a.employeeName).localeCompare(String(b.employeeName)));
}

export function summarizeWorkReportEmployees(employees) {
  return employees.reduce((summary, employee) => {
    summary.total += 1;
    if (!employee.morningReports.length) summary.morningPending += 1;
    if (!employee.eveningReports.length) summary.eveningPending += 1;
    if (employee.morningReports.length && employee.eveningReports.length) summary.fullySubmitted += 1;
    return summary;
  }, { total: 0, morningPending: 0, eveningPending: 0, fullySubmitted: 0 });
}

export function paginateWorkReportEmployees(employees, page, pageSize = WORK_REPORT_PAGE_SIZE) {
  const pageCount = Math.max(1, Math.ceil(employees.length / pageSize));
  const currentPage = Math.min(Math.max(1, page), pageCount);
  return { page: currentPage, pageCount, total: employees.length, items: employees.slice((currentPage - 1) * pageSize, currentPage * pageSize) };
}

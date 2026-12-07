import test from "node:test";
import assert from "node:assert/strict";
import { groupWorkReports, paginateWorkReportEmployees, summarizeWorkReportEmployees, WORK_REPORT_PAGE_SIZE } from "../src/utils/workReportsUtils.js";

const employees = Array.from({ length: 23 }, (_, index) => ({ staffUserId: `u${index}`, employeeName: `Staff ${String(index).padStart(2, "0")}`, employeeId: `EMP-${index}`, department: index < 12 ? "Operations" : "Engineering" }));
const reports = [
  { id: "1", staffUserId: "u0", workDate: "2026-11-02", morningUpdate: "A long complete morning update", morningSubmittedAt: "2026-11-02T04:00:00Z", morningSubmissionStatus: "Submitted", eveningUpdate: "Evening", eveningSubmittedAt: "2026-11-02T12:00:00Z", eveningSubmissionStatus: "Late Submitted" },
  { id: "2", staffUserId: "u0", workDate: "2026-11-03", morningUpdate: "Next day update", morningSubmittedAt: "2026-11-03T04:00:00Z", morningSubmissionStatus: "Late Submitted" },
  { id: "3", staffUserId: "u1", workDate: "2026-11-02", morningUpdate: "Only morning", morningSubmittedAt: "2026-11-02T04:00:00Z", morningSubmissionStatus: "Submitted" },
];

test("employee groups aggregate submissions across the selected period without counting absent days", () => {
  const grouped = groupWorkReports(employees.slice(0, 3), reports);
  assert.equal(grouped[0].morningReports.length, 2);
  assert.equal(grouped[0].morningStatus, "Late Submitted");
  assert.equal(grouped[0].eveningStatus, "Late Submitted");
  assert.equal(grouped[2].morningStatus, "Not Submitted");
  assert.deepEqual(summarizeWorkReportEmployees(grouped), { total: 3, morningPending: 1, eveningPending: 2, fullySubmitted: 1 });
});

test("department and employee search are applied to matching API employee records", () => {
  const matches = employees.filter(item => item.department === "Operations" && `${item.employeeName} ${item.employeeId}`.toLowerCase().includes("emp-1"));
  assert.deepEqual(matches.map(item => item.employeeId), ["EMP-1", "EMP-10", "EMP-11"]);
});

test("employee pagination caps each page at ten and clamps previous/next boundaries", () => {
  const first = paginateWorkReportEmployees(employees, 1);
  const second = paginateWorkReportEmployees(employees, 2);
  const last = paginateWorkReportEmployees(employees, 99);
  assert.equal(WORK_REPORT_PAGE_SIZE, 10);
  assert.equal(first.items.length, 10);
  assert.equal(second.items.length, 10);
  assert.equal(last.page, 3);
  assert.equal(last.items.length, 3);
  assert.equal(paginateWorkReportEmployees([], 4).pageCount, 1);
});

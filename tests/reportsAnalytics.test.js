import test from "node:test";
import assert from "node:assert/strict";
import { aggregateAttendanceTrend, compareDepartments, filterReportEmployees, filterReportRecords, summarizeReportRecords } from "../src/utils/reportsAnalytics.js";

const records = [
  { id: "1", date: "2026-11-02", employeeId: "E1", status: "Delayed", checkIn: "10:50:00", checkOut: "18:00:00", workingMinutes: 430, employee: { department: "Engineering" } },
  { id: "2", date: "2026-11-02", employeeId: "E2", status: "Delayed", checkIn: "11:00:00", employee: { department: "Engineering" } },
  { id: "3", date: "2026-11-02", employeeId: "E3", status: "Grace Time", checkIn: "10:32:00", checkOut: "18:00:00", workingMinutes: 448, employee: { department: "Engineering" } },
  { id: "4", date: "2026-11-02", employeeId: "E4", status: "Absent", employee: { department: "Engineering" } },
  { id: "5", date: "2026-11-03", employeeId: "E5", status: "Leave", employee: { department: "Engineering" } },
  { id: "6", date: "2026-11-03", employeeId: "E6", status: "Permission", employee: { department: "Engineering" } },
  { id: "7", date: "2026-11-03", employeeId: "E7", status: "Half-day", checkIn: "10:00:00", checkOut: "14:00:00", workingMinutes: 240, employee: { department: "Engineering" } },
];

test("delayed and grace records count as attended and absent remains a separate trend bucket", () => {
  const summary = summarizeReportRecords(records);
  assert.equal(summary.present, 0);
  assert.equal(summary.delayed, 2);
  assert.equal(summary.grace, 1);
  assert.equal(summary.attended, 4);
  assert.equal(summary.absent, 1);
  assert.equal(summary.approvedLeave, 1);
  assert.equal(summary.permissionDays, 1);
  assert.equal(summary.halfDays, 1);
  assert.equal(summary.onTimeRate, 25);
  const trend = aggregateAttendanceTrend(records, "Daily");
  assert.deepEqual([trend[0].present, trend[0].grace, trend[0].delayed, trend[0].absent], [0, 1, 2, 1]);
});

test("employee, department and date filters compose and prevent stale records", () => {
  const employees = [{ id: "E1", department: "Engineering" }, { id: "E2", department: "Engineering" }];
  assert.deepEqual(filterReportRecords(records, employees, { from: "2026-11-02", to: "2026-11-02", department: "Engineering", employeeId: "E2" }).map(item => item.employeeId), ["E2"]);
  assert.equal(filterReportRecords(records, employees, { from: "2026-11-02", to: "2026-11-03", department: "Sales", employeeId: "" }).length, 0);
});

test("report employee search matches partial names, IDs, and departments case-insensitively", () => {
  const employees = [
    { id: "EMP-102", employeeId: "EMP-102", name: "Asha Kumar", department: "Engineering" },
    { id: "EMP-205", employeeId: "EMP-205", name: "Ravi Shah", department: "Human Resources" },
  ];
  assert.deepEqual(filterReportEmployees(employees, { search: "ASHA" }).map(item => item.id), ["EMP-102"]);
  assert.deepEqual(filterReportEmployees(employees, { search: "p-20" }).map(item => item.id), ["EMP-205"]);
  assert.deepEqual(filterReportEmployees(employees, { search: "resources" }).map(item => item.id), ["EMP-205"]);
  assert.deepEqual(filterReportEmployees(employees, { department: "Engineering", search: "resources" }), []);
});

test("department metrics include delayed attended days and exclude invalid durations", () => {
  const [engineering] = compareDepartments(records);
  assert.equal(engineering.presentPercentage, 70);
  assert.equal(engineering.delayedPercentage, 40);
  assert.equal(engineering.absentPercentage, 20);
  assert.equal(engineering.averageWorkingHours, 6.21);
  assert.equal(engineering.validWorkingDurationCount, 3);
});

test("incomplete checkouts and zero denominator are safe", () => {
  assert.equal(summarizeReportRecords([{ date: "2026-11-01", employeeId: "E1", checkIn: "09:00" }]).incompleteCheckouts, 1);
  assert.equal(summarizeReportRecords([]).onTimeRate, null);
  assert.equal(compareDepartments([{ date: "2026-11-01", status: "Leave", employee: { department: "Ops" } }])[0].absentPercentage, null);
});

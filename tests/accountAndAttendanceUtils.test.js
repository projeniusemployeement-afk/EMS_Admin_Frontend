import test from "node:test";
import assert from "node:assert/strict";
import { buildAccountCreatePayload } from "../src/utils/accountPayload.js";
import { validateAccount } from "../src/utils/validationUtils.js";
import { readListPage } from "../src/utils/apiListUtils.js";
import { attendanceStatus, filterAttendanceRecords, parseTime, summarizeAttendance, validateAttendanceRecords, workingHoursBetween } from "../src/utils/attendanceUtils.js";
import { compareMonthlySummaries, monthKeysBetween, paginateMonthlySummaries, previousMonthKey, summarizeAttendanceRange, summaryExportRows } from "../src/utils/attendanceSummaryUtils.js";

test("Admin create payload omits server-owned identifiers and confirmation fields", () => {
  const form = { name: "Test Admin", role: "admin", department: "Operations", designation: "Coordinator", status: "active", password: "ValidAccountPass2026!", id: "", internalId: "unsafe", loginId: "legacy", employeeId: "client-id", email: "client@example.com", permissions: { dashboard: true } };
  const payload = buildAccountCreatePayload(form);
  assert.deepEqual(Object.keys(payload).sort(), ["department", "designation", "name", "password", "permissions", "role", "status"].sort());
  assert.equal("confirmPassword" in payload, false);
  assert.equal("id" in payload, false);
  assert.equal("internalId" in payload, false);
});

test("Admin account edit validation accepts a unique email and rejects malformed or duplicate emails", () => {
  const edited = { id: "user-1", name: "ANITA", email: "anita@example.com", role: "staff", password: "", confirmPassword: "" };
  assert.equal(validateAccount(edited, [{ id: "user-1", email: "old@example.com" }, { id: "user-2", email: "other@example.com" }], { editing: true }), "");
  assert.match(validateAccount({ ...edited, email: "invalid" }, [], { editing: true }), /valid work email/);
  assert.match(validateAccount(edited, [{ id: "user-2", email: "ANITA@example.com" }], { editing: true }), /already assigned/);
});

test("Admin account list client reads rows and pagination from the API response envelope", () => {
  const superAdminRow = { role: "super_admin" };
  const adminRow = { role: "admin" };
  assert.deepEqual(readListPage({ data: [superAdminRow, adminRow], pagination: { pages: 3 } }), { items: [superAdminRow, adminRow], pages: 3 });
  assert.deepEqual(readListPage([adminRow]), { items: [], pages: 1 });
});

test("attendance classification keeps backend time and policy boundaries", () => {
  assert.equal(parseTime("09:15:32"), 9 * 3600 + 15 * 60 + 32);
  assert.equal(attendanceStatus("10:29:59"), "Present");
  assert.equal(attendanceStatus("10:30:00"), "Grace Time");
  assert.equal(attendanceStatus("10:35:00"), "Grace Time");
  assert.equal(attendanceStatus("10:35:01"), "Delayed");
});

test("attendance records preserve validated server times", () => {
  const records = validateAttendanceRecords([{ id: "attendance-1", employeeId: "STAFF-1", date: "2026-10-27", checkIn: "09:15:32", checkOut: "18:04:10", status: "Present" }]);
  assert.equal(records.length, 1);
  assert.equal(records[0].checkOut, "18:04:10");
  assert.equal(records[0].status, "Present");
});

test("attendance summaries include Grace Time and Delayed records in Present counts", () => {
  const records = [
    { employeeId: "EMP-1", date: "2026-12-01", checkIn: "09:00:00", status: "Present", checkOut: "17:00:00" },
    { employeeId: "EMP-2", date: "2026-12-01", checkIn: "10:32:00", status: "Grace Time", checkOut: "17:00:00" },
    { employeeId: "EMP-3", date: "2026-12-01", checkIn: "10:40:00", status: "Delayed" },
    { employeeId: "EMP-4", date: "2026-12-01", status: "Absent" }
  ];
  const summary = summarizeAttendance(records);
  assert.equal(summary.present, 3);
  assert.equal(summary.grace, 1);
  assert.equal(summary.delayed, 1);
  assert.equal(summary.missingCheckout, 1);
  assert.equal(summary.absent, 1);
});

test("working hours show Pending until check-out and calculate completed durations", () => {
  assert.equal(workingHoursBetween("09:00:00", ""), "Pending");
  assert.equal(workingHoursBetween("09:00:00", "17:30:00"), "8h 30m");
  assert.equal(workingHoursBetween("17:00:00", "09:00:00"), "Pending");
});

test("monthly employee pagination returns ten rows and clamps the page", () => {
  const employees = Array.from({ length: 23 }, (_, index) => ({ employeeId: `EMP-${index}` }));
  assert.equal(paginateMonthlySummaries(employees, 1).rows.length, 10);
  assert.equal(paginateMonthlySummaries(employees, 3).rows.length, 3);
  assert.deepEqual(paginateMonthlySummaries(employees, 8), { page: 3, pages: 3, rows: employees.slice(20) });
});

test("employee totals date range loads every intersecting month and aggregates only selected working dates", () => {
  assert.deepEqual(monthKeysBetween("2026-12-29", "2027-01-03"), ["2026-12", "2027-01"]);
  assert.deepEqual(monthKeysBetween("2027-02-01", "2027-01-01"), []);
  const summary = { employeeId: "EMP-1", employeeName: "Asha", department: "Ops" };
  const totals = summarizeAttendanceRange([
    { configured: true, summaries: [summary], records: [
      { employeeId: "EMP-1", date: "2026-12-31", isWorkingDay: true, status: "Delayed", attendanceId: "a1" },
      { employeeId: "EMP-1", date: "2026-12-30", isWorkingDay: true, status: "Absent" }
    ] },
    { configured: true, summaries: [summary], records: [
      { employeeId: "EMP-1", date: "2027-01-01", isWorkingDay: true, status: "Delayed", attendanceId: "a2" },
      { employeeId: "EMP-1", date: "2027-01-02", isWorkingDay: false, status: "Present", attendanceId: "a3" }
    ] }
  ], "2026-12-31", "2027-01-01", "2027-01-01");
  assert.equal(totals[0].totalWorkingDays, 2);
  assert.equal(totals[0].presentDays, 2);
  assert.equal(totals[0].absentDays, 0);
  assert.equal(totals[0].delayedEntries, 2);
  assert.equal(totals[0].lateEntryDeduction, 0);
});

test("monthly comparison handles year boundaries, missing prior data, and zero percentage baselines", () => {
  assert.equal(previousMonthKey("2026-01"), "2025-12");
  assert.equal(previousMonthKey("2026-13"), "");
  const current = { summaries: [{ employeeId: "EMP-1", presentDays: 3, approvedLeaveDays: 0, absentDays: 0, delayedEntries: 1, permissionDays: null, halfDays: null, lateEntryDeduction: 0, attendanceCredit: 3, eligibleWorkingDays: 3 }] };
  const prior = { summaries: [{ employeeId: "EMP-1", presentDays: 0, approvedLeaveDays: 0, absentDays: 0, delayedEntries: 0, permissionDays: null, halfDays: null, lateEntryDeduction: 0, attendanceCredit: 0, eligibleWorkingDays: 0 }] };
  const rows = compareMonthlySummaries(current, prior, "EMP-1");
  assert.equal(rows.find(item => item.key === "presentDays").difference, 3);
  assert.equal(rows.find(item => item.key === "attendancePercentage").current, 100);
  assert.equal(rows.find(item => item.key === "attendancePercentage").previous, null);
  assert.equal(rows.find(item => item.key === "attendancePercentage").percentageChange, null);
});

test("monthly CSV rows use selected employee summaries and keep unsupported policy fields explicit", () => {
  const rows = summaryExportRows([{ employeeName: "Asha", employeeId: "EMP-1", department: "Ops", totalWorkingDays: 20, presentDays: 18, approvedLeaveDays: 1, absentDays: 1, delayedEntries: 2, lateEntryDeduction: 0.5, attendancePercentage: 95 }]);
  assert.equal(rows.length, 1);
  assert.equal(rows[0][6], 2);
  assert.equal(rows[0][7], 0.5);
  assert.equal(rows[0][8], "Unavailable");
  assert.equal(rows[0][9], "Unavailable");
});

test("attendance filters combine date, employee, department, type, status and search without shifting date keys", () => {
  const records = [
    { id: "a1", employeeId: "STAFF-1", date: "2026-10-27", checkIn: "09:15:32", department: "Ops" },
    { id: "a2", employeeId: "STAFF-1", date: "2026-10-28", checkIn: "09:15:32", department: "Ops" },
    { id: "a3", employeeId: "STAFF-2", date: "2026-10-27", checkIn: "10:40:00", department: "Finance" }
  ];
  const employees = [
    { id: "STAFF-1", name: "Asha Rao", department: "Ops", employeeType: "Permanent" },
    { id: "STAFF-2", name: "Ben Das", department: "Finance", employeeType: "Contract" }
  ];
  const filtered = filterAttendanceRecords(records, { month: "2026-10", date: "2026-10-27", department: "Ops", employeeType: "Permanent", status: "Present", search: "asha", employees });
  assert.deepEqual(filtered.map(record => record.id), ["a1"]);
  assert.deepEqual(filterAttendanceRecords(records, { month: "2026-10", date: "", employees }).map(record => record.id), ["a2", "a1", "a3"]);
});

import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const source = path => readFileSync(new URL(path, import.meta.url), "utf8");

test("dashboard labels and event metadata use readable separators", () => {
  const dashboard = source("../src/page/DashboardPage.jsx");
  assert.match(dashboard, / · Employee-day totals/);
  assert.match(dashboard, />View summary</);
  assert.match(dashboard, />Open calendar</);
  assert.doesNotMatch(dashboard, /dashboard\?|summary \?|calendar \?|\} \? \{/);
});

test("calendar event details and attendance analytics do not use question marks as separators", () => {
  const eventDetails = source("../src/components/calendar/EventDetails/EventDetails.jsx");
  const monthlyAttendance = source("../src/components/attendance/MonthlyEmployeeAttendanceDetails/MonthlyEmployeeAttendanceDetails.jsx");
  const employeeAnalytics = source("../src/components/reports/EmployeeAnalyticsPanel/EmployeeAnalyticsPanel.jsx");
  assert.doesNotMatch(eventDetails, /\} \? \{/);
  assert.doesNotMatch(monthlyAttendance, /\} \? \{|day \? \{| \? Approved:|month\?s/);
  assert.doesNotMatch(employeeAnalytics, /\} \? \{|rate \? selected/);
});

test("User Access no longer renders the informational warning", () => {
  const userAccess = source("../src/page/UserAccessManagementPage.jsx");
  assert.doesNotMatch(userAccess, /Manage portal accounts and permissions here/);
  assert.match(userAccess, /Portal accounts/);
  assert.match(userAccess, /Search accounts/);
});

import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const read = path => readFileSync(new URL(path, import.meta.url), "utf8");

test("Correct Attendance hides the date picker and orders the remaining correction fields", () => {
  const form = read("../src/components/attendance/AttendanceCorrection/AttendanceCorrection.jsx");
  const grid = form.slice(form.indexOf("<div className=\"admin-attendance-correction-grid\">"), form.indexOf("{error &&"));
  assert.match(grid, /!record && <label className="admin-field">Attendance Date/);
  assert.match(grid, /record && <label className="admin-field">Location Address/);
  assert.ok(grid.indexOf(">Status<") < grid.indexOf("record && <label className=\"admin-field\">Location Address"));
  assert.ok(grid.indexOf("record && <label className=\"admin-field\">Location Address") < grid.indexOf(">Check-in<"));
  assert.ok(grid.indexOf(">Check-in<") < grid.indexOf(">Check-out (optional)<"));
  assert.ok(grid.indexOf(">Check-out (optional)<") < grid.indexOf("Reason for Correction"));
  assert.doesNotMatch(form, /if \(record && date !== record\.date\)/);
});

test("Attendance correction saves continue to target the selected record ID", () => {
  const page = read("../src/page/AttendancePage.jsx");
  assert.match(page, /adminApi\.correctAttendance\(editingRecord\.id, body\)/);
});

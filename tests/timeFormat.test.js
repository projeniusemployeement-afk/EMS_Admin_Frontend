import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { formatTime12Hour, parseTime12Hour, splitTime12Hour } from "../src/utils/timeFormat.js";

test("24-hour values format to clear 12-hour display, including midnight and noon", () => {
  assert.equal(formatTime12Hour("09:00"), "09:00 AM");
  assert.equal(formatTime12Hour("13:30"), "01:30 PM");
  assert.equal(formatTime12Hour("18:45"), "06:45 PM");
  assert.equal(formatTime12Hour("00:00"), "12:00 AM");
  assert.equal(formatTime12Hour("12:00"), "12:00 PM");
  assert.equal(formatTime12Hour("25:00"), "");
});

test("12-hour choices convert to backend HH:mm without AM/PM errors", () => {
  assert.equal(parseTime12Hour("12:00", "AM"), "00:00");
  assert.equal(parseTime12Hour("12:00", "PM"), "12:00");
  assert.equal(parseTime12Hour("01:30", "PM"), "13:30");
  assert.equal(parseTime12Hour("06:45", "PM"), "18:45");
  assert.equal(parseTime12Hour("13:30", "PM"), "");
  assert.deepEqual(splitTime12Hour("12:00"), { time: "12:00", meridiem: "PM" });
});

test("Admin Portal time controls use the reusable 12-hour input and keep the backend HH:mm format", () => {
  const adminCalendar = readFileSync(new URL("../src/page/AdminCalendarPage.jsx", import.meta.url), "utf8");
  const settings = readFileSync(new URL("../src/page/AdminSettingsPage.jsx", import.meta.url), "utf8");
  const correction = readFileSync(new URL("../src/components/attendance/AttendanceCorrection/AttendanceCorrection.jsx", import.meta.url), "utf8");
  const legacyEventForm = readFileSync(new URL("../src/components/calendar/EventForm/EventForm.jsx", import.meta.url), "utf8");
  assert.doesNotMatch(`${adminCalendar}\n${settings}\n${correction}\n${legacyEventForm}`, /type="time"/);
  assert.match(adminCalendar, /Time12HourInput/);
  assert.match(settings, /Time12HourInput/);
  assert.match(correction, /Time12HourInput/);
  assert.match(legacyEventForm, /Time12HourInput/);
  assert.match(adminCalendar, /startTime: "09:00"/);
});

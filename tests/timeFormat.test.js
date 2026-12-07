import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createTimeInputDraft, formatTime12Hour, parseTime12Hour, splitTime12Hour, updateTimeInputDraft } from "../src/utils/timeFormat.js";
import { saveAndConfirmSettings, saveSettingsRequest, validateWorkReportSettings } from "../src/utils/adminSettings.js";
import { calendarEventRequest } from "../src/utils/calendarUtils.js";

test("24-hour values format to clear 12-hour display, including midnight and noon", () => {
  assert.equal(formatTime12Hour("09:00"), "09:00 AM");
  assert.equal(formatTime12Hour("13:30"), "01:30 PM");
  assert.equal(formatTime12Hour("18:45"), "06:45 PM");
  assert.equal(formatTime12Hour("00:00"), "12:00 AM");
  assert.equal(formatTime12Hour("12:00"), "12:00 PM");
  assert.equal(formatTime12Hour("13:30:45"), "01:30 PM");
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

test("hour and minute drafts are independent, bounded, and commit backend values on AM/PM change", () => {
  let draft = createTimeInputDraft("09:00");
  draft = updateTimeInputDraft(draft, { type: "hour", value: "10" });
  assert.equal(draft.hour, "10");
  assert.equal(draft.minute, "00");
  assert.equal(draft.backendValue, "10:00");
  draft = updateTimeInputDraft(draft, { type: "minute", value: "35" });
  assert.equal(draft.time, "10:35");
  assert.equal(draft.backendValue, "10:35");
  draft = updateTimeInputDraft(draft, { type: "meridiem", value: "PM" });
  assert.equal(draft.backendValue, "22:35");
  assert.equal(updateTimeInputDraft(draft, { type: "hour", value: "13" }).backendValue, undefined);
  assert.equal(updateTimeInputDraft(draft, { type: "minute", value: "60" }).backendValue, undefined);
  assert.equal(updateTimeInputDraft(draft, { type: "hour", value: "10200" }).hour, "10");
});

test("editing saved times preserves the untouched part and independent fields do not share state", () => {
  const start = updateTimeInputDraft(createTimeInputDraft("11:58"), { type: "minute", value: "05" });
  const end = updateTimeInputDraft(createTimeInputDraft("13:40"), { type: "hour", value: "02" });
  assert.equal(start.hour, "11");
  assert.equal(start.backendValue, "11:05");
  assert.equal(end.minute, "40");
  assert.equal(end.backendValue, "14:40");
});

test("Calendar create and edit payloads keep converted start and end values in backend HH:mm format", () => {
  let start = updateTimeInputDraft(createTimeInputDraft("09:00"), { type: "hour", value: "10" });
  start = updateTimeInputDraft(start, { type: "minute", value: "35" });
  start = updateTimeInputDraft(start, { type: "meridiem", value: "PM" });
  let end = updateTimeInputDraft(createTimeInputDraft("10:00"), { type: "hour", value: "12" });
  end = updateTimeInputDraft(end, { type: "minute", value: "00" });
  end = updateTimeInputDraft(end, { type: "meridiem", value: "AM" });
  const payload = calendarEventRequest({ title: "Test", startTime: start.backendValue, endTime: end.backendValue });
  assert.equal(payload.body.startTime, "22:35");
  assert.equal(payload.body.endTime, "00:00");
});

test("work report validation is independent by window and settings save reports API success or failure", async () => {
  const draft = { morningUpdateEnabled: true, morningUpdateStartTime: "08:00", morningUpdateEndTime: "12:00", eveningUpdateEnabled: true, eveningUpdateStartTime: "13:00", eveningUpdateEndTime: "18:00" };
  assert.equal(validateWorkReportSettings(draft), "");
  assert.match(validateWorkReportSettings({ ...draft, eveningUpdateStartTime: "18:30" }), /Evening Update end time/);
  assert.match(validateWorkReportSettings({ ...draft, morningUpdateEndTime: "" }), /Morning Update/);
  const payloads = [];
  const result = await saveSettingsRequest(async (url, options) => { payloads.push({ url, ...options }); return { ...draft, absenceCutoffTime: "17:30" }; }, draft);
  assert.equal(result.saved.morningUpdateStartTime, "08:00");
  assert.equal(result.saved.eveningUpdateStartTime, "13:00");
  assert.equal(payloads.length, 1);
  assert.equal(payloads[0].url, "/settings");
  assert.equal(payloads[0].method, "PATCH");
  assert.deepEqual(payloads[0].body, draft);
  const failed = await saveSettingsRequest(async () => { throw new Error("network unavailable"); }, draft);
  assert.equal(failed.saved, null);
  assert.equal(failed.error, "network unavailable");
});

test("settings save reloads persisted values before reporting success", async () => {
  const calls = [];
  const persisted = { absenceCutoffTime: "17:30", morningUpdateEnabled: true, morningUpdateStartTime: "08:10", morningUpdateEndTime: "12:00", eveningUpdateEnabled: false, eveningUpdateStartTime: "13:00", eveningUpdateEndTime: "18:00" };
  const result = await saveAndConfirmSettings(async (url, options) => {
    calls.push({ url, ...options });
    return options.method === "PATCH" ? persisted : persisted;
  }, persisted);
  assert.equal(calls[0].url, "/settings");
  assert.equal(calls[0].method, "PATCH");
  assert.equal(calls[1].url, "/settings");
  assert.equal(calls[1].method, "GET");
  assert.deepEqual(result.saved, persisted);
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
  const sharedInput = readFileSync(new URL("../src/components/common/Time12HourInput/Time12HourInput.jsx", import.meta.url), "utf8");
  assert.match(sharedInput, /draft\.hour/);
  assert.match(sharedInput, /draft\.minute/);
  assert.match(sharedInput, /updatePart\("hour", event\.target\.value\)/);
  assert.match(sharedInput, /updatePart\("minute", event\.target\.value\)/);
  assert.match(sharedInput, /onChange=\{event => updateMeridiem\(event\.target\.value\)\}/);
  assert.match(adminCalendar, /startTime: value/);
  assert.match(adminCalendar, /endTime: value/);
  assert.match(adminCalendar, /useState\(\(\) => initial \? \{ \.\.\.initial \}/);
});

import test from "node:test";
import assert from "node:assert/strict";
import { calendarEventRequest, calendarTodayState, moveCalendarMonth } from "../src/utils/calendarUtils.js";

test("calendar edit keeps the existing ID in the PATCH URL and strips system fields from the body", () => {
  const request = calendarEventRequest({ _id: "mongo-id", id: "event-id", createdBy: "creator", createdAt: "created", updatedAt: "updated", publishedAt: "published", title: "Town hall", description: "Quarterly update", category: "Other", customCategory: "Town hall", startDate: "2026-12-01", endDate: "2026-12-01", startTime: "10:00", endTime: "11:00", allDay: false, status: "Published", audience: "Other", customAudience: "Design", scheduledAt: null });
  assert.equal(request.path, "/calendar/event-id");
  assert.equal(request.method, "PATCH");
  assert.equal(request.body.title, "Town hall");
  assert.equal(request.body.customCategory, "Town hall");
  assert.equal(request.body.customAudience, "Design");
  for (const key of ["_id", "id", "createdBy", "createdAt", "updatedAt", "publishedAt"]) assert.equal(Object.hasOwn(request.body, key), false);
});

test("calendar create and edit requests send the same editable field contract", () => {
  const source = { _id: "mongo-id", id: "event-id", title: "Town hall", description: "Update", category: "Company", customCategory: "", startDate: "2027-01-12", endDate: "2027-01-12", startTime: "10:00", endTime: "11:00", allDay: true, status: "Draft", audience: "All employees", customAudience: "", scheduledAt: null, createdBy: "creator", createdAt: "created", updatedAt: "updated", publishedAt: "published", priority: "High" };
  const createFields = Object.fromEntries(Object.entries(source).filter(([key]) => key !== "id" && key !== "_id"));
  const create = calendarEventRequest(createFields);
  const edit = calendarEventRequest(source);
  assert.equal(create.method, "POST");
  assert.equal(create.path, "/calendar");
  assert.deepEqual(Object.keys(create.body).sort(), Object.keys(edit.body).sort());
  assert.deepEqual(Object.keys(edit.body).sort(), ["allDay", "audience", "category", "customAudience", "customCategory", "description", "endDate", "endTime", "scheduledAt", "startDate", "startTime", "status", "title"].sort());
  assert.equal(edit.path, "/calendar/event-id");
  assert.equal(Object.hasOwn(edit.body, "id"), false);
  assert.equal(Object.hasOwn(edit.body, "priority"), false);
});

test("calendar creation uses POST and only the create endpoint", () => {
  const request = calendarEventRequest({ title: "Launch", startDate: "2026-12-01", endDate: "2026-12-01", status: "Draft" });
  assert.equal(request.path, "/calendar");
  assert.equal(request.method, "POST");
});

test("calendar month navigation crosses year boundaries and carries the selected date", () => {
  const jan = moveCalendarMonth(new Date(2027, 0, 1), "2027-01-31", -1);
  assert.equal(jan.month.getFullYear(), 2026);
  assert.equal(jan.month.getMonth(), 11);
  assert.equal(jan.selected, "2026-12-31");
  const dec = moveCalendarMonth(new Date(2026, 11, 1), "2026-12-15", 1);
  assert.equal(dec.month.getFullYear(), 2027);
  assert.equal(dec.month.getMonth(), 0);
  assert.equal(dec.selected, "2027-01-15");
});

test("calendar month navigation clamps dates that do not exist in the destination month", () => {
  const february = moveCalendarMonth(new Date(2027, 0, 1), "2027-01-31", 1);
  assert.equal(february.selected, "2027-02-28");
});

test("Today navigation selects today's date and its month", () => {
  const today = calendarTodayState("2026-12-02");
  assert.equal(today.month.getFullYear(), 2026);
  assert.equal(today.month.getMonth(), 11);
  assert.equal(today.selected, "2026-12-02");
});

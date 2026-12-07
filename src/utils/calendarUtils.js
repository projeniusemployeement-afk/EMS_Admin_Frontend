import { datesBetween, isDateKey, toDateKey } from "./dateUtils.js";
export const EVENT_CATEGORIES = ["Company", "Holiday", "Meeting", "Training", "Workshop", "People", "Team", "Other"];
export const EVENT_STATUSES = ["Draft", "Scheduled", "Published", "Cancelled"];
export const CALENDAR_EVENT_FIELDS = ["title", "description", "category", "customCategory", "startDate", "endDate", "startTime", "endTime", "allDay", "status", "audience", "customAudience", "scheduledAt"];
export function calendarEventPayload(event) {
  return Object.fromEntries(CALENDAR_EVENT_FIELDS.filter(field => Object.hasOwn(event || {}, field)).map(field => [field, event[field]]));
}
export function calendarEventRequest(event) {
  const id = event?.id || event?._id;
  return { path: id ? `/calendar/${encodeURIComponent(id)}` : "/calendar", method: id ? "PATCH" : "POST", body: calendarEventPayload(event) };
}
export function indiaDateKey(date = new Date()) {
  const parts = Object.fromEntries(new Intl.DateTimeFormat("en", { timeZone: "Asia/Kolkata", year: "numeric", month: "2-digit", day: "2-digit" }).formatToParts(date).map(part => [part.type, part.value]));
  return `${parts.year}-${parts.month}-${parts.day}`;
}
export function calendarTodayState(today = indiaDateKey()) {
  const date = new Date(`${today}T12:00:00`);
  return { month: new Date(date.getFullYear(), date.getMonth(), 1), selected: toDateKey(date) };
}
export function moveCalendarMonth(month, selected, delta) {
  const nextMonth = new Date(month.getFullYear(), month.getMonth() + delta, 1);
  const selectedDate = isDateKey(selected) ? new Date(`${selected}T12:00:00`) : month;
  const day = Math.min(selectedDate.getDate(), new Date(nextMonth.getFullYear(), nextMonth.getMonth() + 1, 0).getDate());
  return { month: nextMonth, selected: toDateKey(new Date(nextMonth.getFullYear(), nextMonth.getMonth(), day)) };
}
export function normalizeEvent(event) {
  if (!event || typeof event !== "object" || Array.isArray(event)) return null;
  if (typeof event.id !== "string" || !event.id || typeof event.title !== "string" || !event.title.trim()) return null;
  if (!isDateKey(event.startDate) || !isDateKey(event.endDate) || event.endDate < event.startDate) return null;
  const status = EVENT_STATUSES.includes(event.status) ? event.status : "Draft";
  return {
    ...event,
    title: event.title.trim(),
    description: typeof event.description === "string" ? event.description : "",
    category: EVENT_CATEGORIES.includes(event.category) ? event.category : "Other",
    status,
    allDay: Boolean(event.allDay),
    audience: typeof event.audience === "string" ? event.audience : "All staff",
    startTime: typeof event.startTime === "string" ? event.startTime : "",
    endTime: typeof event.endTime === "string" ? event.endTime : ""
  };
}
export function normalizeEvents(value) {
  if (!Array.isArray(value)) return [];
  return value.map(normalizeEvent).filter(Boolean);
}
export function eventsForDate(events, date, {
  publishedOnly = false
} = {}) {
  return normalizeEvents(events).filter(event => (!publishedOnly || event.status === "Published") && event.startDate <= date && event.endDate >= date);
}
export function datesForEvent(event) {
  return datesBetween(event.startDate, event.endDate);
}
export function validateEventDraft(draft, { existingStartDate = "" } = {}) {
  if (!draft.title?.trim()) return "Add an event title.";
  if (!isDateKey(draft.startDate) || !isDateKey(draft.endDate)) return "Choose valid start and end dates.";
  const today = indiaDateKey();
  if (draft.startDate < today) return "Events cannot be created for past dates. Please select today or a future date.";
  if (draft.endDate < draft.startDate) return "The end date must be on or after the start date.";
  if (draft.category === "Other" && !draft.customCategory?.trim()) return "Enter a custom category.";
  if (draft.audience === "Other" && !draft.customAudience?.trim()) return "Enter a custom audience.";
  if (draft.status === "Scheduled" && (!draft.scheduledAt || new Date(draft.scheduledAt) <= new Date())) return "Choose a future publication date and time.";
  if (!draft.allDay && draft.startTime && draft.endTime && draft.startDate === draft.endDate && draft.endTime < draft.startTime) return "The end time must be after the start time.";
  return "";
}

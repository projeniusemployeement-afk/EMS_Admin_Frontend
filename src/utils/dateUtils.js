export function toDateKey(date = new Date()) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}
export function toMonthKey(date = new Date()) {
  return toDateKey(date).slice(0, 7);
}
export function formatDate(value, options = {
  month: "short",
  day: "numeric",
  year: "numeric"
}) {
  if (!isDateKey(value)) return "Date unavailable";
  return new Date(`${value}T12:00:00`).toLocaleDateString("en-US", options);
}
export function formatDateDMY(value) {
  if (value == null || value === "") return "Date unavailable";
  let year, month, day;
  if (isDateKey(value)) [year, month, day] = value.split("-");
  else {
    const date = value instanceof Date ? value : new Date(value);
    if (!Number.isFinite(date.valueOf())) return "Date unavailable";
    year = String(date.getFullYear()); month = String(date.getMonth() + 1).padStart(2, "0"); day = String(date.getDate()).padStart(2, "0");
  }
  return `${day}-${month}-${year}`;
}
export function isDateKey(value) {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [year, month, day] = value.split("-").map(Number);
  const parsed = new Date(year, month - 1, day);
  return parsed.getFullYear() === year && parsed.getMonth() === month - 1 && parsed.getDate() === day;
}
export function datesBetween(start, end) {
  if (!isDateKey(start) || !isDateKey(end) || end < start) return [];
  const dates = [];
  const cursor = new Date(`${start}T12:00:00`);
  const last = new Date(`${end}T12:00:00`);
  while (cursor <= last) {
    dates.push(toDateKey(cursor));
    cursor.setDate(cursor.getDate() + 1);
  }
  return dates;
}

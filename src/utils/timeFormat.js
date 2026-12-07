export function formatTime12Hour(value) {
  if (!/^(?:[01]\d|2[0-3]):[0-5]\d(?::[0-5]\d)?$/.test(value || "")) return "";
  const [hours, minutes] = value.slice(0, 5).split(":").map(Number);
  return `${String(hours % 12 || 12).padStart(2, "0")}:${String(minutes).padStart(2, "0")} ${hours < 12 ? "AM" : "PM"}`;
}

export function parseTime12Hour(value, meridiem) {
  const match = String(value || "").match(/^(0?[1-9]|1[0-2]):([0-5]\d)$/);
  if (!match || !["AM", "PM"].includes(meridiem)) return "";
  let hours = Number(match[1]) % 12;
  if (meridiem === "PM") hours += 12;
  return `${String(hours).padStart(2, "0")}:${match[2]}`;
}

export function isValidTime12Hour(value) {
  return /^(0?[1-9]|1[0-2]):[0-5]\d$/.test(String(value || ""));
}

export function splitTime12Hour(value) {
  const formatted = formatTime12Hour(value);
  return formatted ? { time: formatted.slice(0, 5), meridiem: formatted.slice(6) } : { time: "", meridiem: "AM" };
}

export function createTimeInputDraft(value) {
  const parts = splitTime12Hour(value);
  return { time: parts.time, hour: parts.time.slice(0, 2), minute: parts.time.slice(3, 5), meridiem: parts.meridiem, backendValue: value || "" };
}

export function updateTimeInputDraft(draft, change) {
  if (change.type === "hour" || change.type === "minute") {
    const value = String(change.value || "").replace(/\D/g, "").slice(0, 2);
    const next = { ...draft, [change.type]: value };
    next.time = next.hour && next.minute ? `${next.hour.padStart(2, "0")}:${next.minute.padStart(2, "0")}` : "";
    next.backendValue = isValidTime12Hour(next.time) ? parseTime12Hour(next.time, next.meridiem) : (next.hour || next.minute ? undefined : "");
    return next;
  }
  if (change.type === "time") {
    const time = change.value;
    const [hour = "", minute = ""] = String(time || "").split(":");
    const next = { ...draft, time, hour: hour.replace(/\D/g, "").slice(0, 2), minute: minute.replace(/\D/g, "").slice(0, 2) };
    next.backendValue = isValidTime12Hour(time) ? parseTime12Hour(time, draft.meridiem) : time === "" ? "" : undefined;
    return next;
  }
  if (change.type === "meridiem" && ["AM", "PM"].includes(change.value)) {
    return { ...draft, meridiem: change.value, backendValue: isValidTime12Hour(draft.time) ? parseTime12Hour(draft.time, change.value) : draft.backendValue };
  }
  return draft;
}

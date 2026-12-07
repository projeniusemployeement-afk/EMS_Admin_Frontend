const backendTimePattern = /^(?:[01]\d|2[0-3]):[0-5]\d$/;

export function validateWorkReportSettings(draft) {
  for (const prefix of ["morningUpdate", "eveningUpdate"]) {
    if (!draft[`${prefix}Enabled`]) continue;
    const start = draft[`${prefix}StartTime`];
    const end = draft[`${prefix}EndTime`];
    const label = prefix === "morningUpdate" ? "Morning" : "Evening";
    if (!backendTimePattern.test(start || "") || !backendTimePattern.test(end || "")) return `Set valid start and end times for ${label} Update.`;
    if (start >= end) return `${label} Update end time must be later than its start time.`;
  }
  return "";
}

export async function saveSettingsRequest(request, payload) {
  try {
    const saved = await request("/settings", { method: "PATCH", body: payload });
    return { saved, error: "" };
  } catch (error) {
    return { saved: null, error: error?.message || "Settings could not be saved. Try again." };
  }
}

export async function saveAndConfirmSettings(request, payload) {
  const result = await saveSettingsRequest(request, payload);
  if (!result.saved) return result;
  try {
    const persisted = await request("/settings", { method: "GET" });
    return { saved: persisted, error: "" };
  } catch (error) {
    return { saved: null, error: error?.message || "Settings were saved, but could not be reloaded. Refresh and try again." };
  }
}

import { useCallback, useEffect, useState } from "react";
import { adminApi } from "../services/api.js";
import { calendarEventRequest } from "../utils/calendarUtils.js";

const normalize = item => ({ ...item, id: item._id || item.id, status: ({ draft: "Draft", scheduled: "Scheduled", published: "Published", cancelled: "Cancelled" })[String(item.status).toLowerCase()] || "Draft" });

export default function useCalendarEvents({ enabled = true } = {}) {
  const [events, setEvents] = useState([]);
  const [loading, setLoading] = useState(Boolean(enabled));
  const [error, setError] = useState("");

  const refresh = useCallback(async () => {
    setLoading(true);
    try {
      const records = await adminApi.getAll("/calendar");
      setEvents(records.map(normalize));
      setError("");
      return records;
    } catch (requestError) {
      setError(requestError.message || "Calendar data could not be loaded.");
      throw requestError;
    } finally { setLoading(false); }
  }, []);

  useEffect(() => { if (enabled) refresh().catch(() => {}); }, [enabled, refresh]);

  async function saveEvent(event) {
    const request = calendarEventRequest(event);
    const result = await adminApi.request(request.path, { method: request.method, body: request.body });
    await refresh();
    return normalize(result);
  }

  async function deleteEvent(id) {
    await adminApi.request(`/calendar/${id}`, { method: "DELETE" });
    await refresh();
  }

  async function setEventStatus(id, status) {
    const event = events.find(item => item.id === id);
    if (!event) return;
    await saveEvent({ ...event, status });
  }

  return { events, setEvents, saveEvent, deleteEvent, setEventStatus, loading, error, refresh, storageAvailable: true };
}

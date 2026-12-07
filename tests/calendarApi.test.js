import test from "node:test";
import assert from "node:assert/strict";
import { adminApi } from "../src/services/api.js";
import { calendarEventRequest } from "../src/utils/calendarUtils.js";

test("CSRF retry resends the original calendar update body, not the server error body", async () => {
  const originalFetch = globalThis.fetch;
  const requests = [];
  let csrfRequests = 0;
  globalThis.fetch = async (url, options) => {
    requests.push({ url: String(url), options });
    if (String(url).endsWith("/auth/csrf")) {
      csrfRequests += 1;
      return new Response(JSON.stringify({ data: { csrfToken: `csrf-${csrfRequests}` } }), { status: 200, headers: { "Content-Type": "application/json" } });
    }
    if (options.headers["X-CSRF-Token"] === "csrf-1") {
      return new Response(JSON.stringify({ error: { code: "CSRF_INVALID", message: "Refresh CSRF." } }), { status: 403, headers: { "Content-Type": "application/json" } });
    }
    return new Response(JSON.stringify({ data: { _id: "event-id", title: "Updated event" } }), { status: 200, headers: { "Content-Type": "application/json" } });
  };
  try {
    const existingPublishedEvent = { id: "event-id", _id: "mongo-id", title: "Updated event", description: "Updated description", category: "Meeting", startDate: "2027-01-12", endDate: "2027-01-13", startTime: "10:30", endTime: "19:00", allDay: false, status: "Published", audience: "Other", customAudience: "Design", customCategory: "", scheduledAt: null, publishedAt: "2026-11-15T09:00:00.000Z", createdBy: "creator", createdAt: "created", updatedAt: "updated", __v: 4 };
    const update = calendarEventRequest(existingPublishedEvent);
    const result = await adminApi.request(update.path, { method: update.method, body: update.body });
    assert.equal(result.title, "Updated event");
    const patchRequests = requests.filter(request => request.options.method === "PATCH");
    assert.equal(patchRequests.length, 2);
    assert.equal(new URL(patchRequests[1].url).pathname, "/api/calendar/event-id");
    const transmittedBody = JSON.parse(patchRequests[1].options.body);
    assert.deepEqual(transmittedBody, update.body);
    for (const key of ["id", "_id", "createdBy", "createdAt", "updatedAt", "publishedAt", "__v"]) assert.equal(Object.hasOwn(transmittedBody, key), false);
    for (const key of ["title", "description", "category", "startDate", "endDate", "startTime", "endTime", "allDay", "status", "audience", "customAudience"]) assert.equal(transmittedBody[key], existingPublishedEvent[key]);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

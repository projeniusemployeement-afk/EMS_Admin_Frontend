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
    const update = calendarEventRequest({ id: "event-id", _id: "mongo-id", title: "Updated event", description: "Updated description", category: "Meeting", startDate: "2027-01-12", endDate: "2027-01-12", startTime: "", endTime: "", allDay: true, status: "Draft", audience: "Engineering", customCategory: "", customAudience: "", scheduledAt: null, createdBy: "creator", createdAt: "created", updatedAt: "updated", __v: 4 });
    const result = await adminApi.request(update.path, { method: update.method, body: update.body });
    assert.equal(result.title, "Updated event");
    const patchRequests = requests.filter(request => request.options.method === "PATCH");
    assert.equal(patchRequests.length, 2);
    assert.equal(new URL(patchRequests[1].url).pathname, "/api/calendar/event-id");
    assert.deepEqual(JSON.parse(patchRequests[1].options.body), update.body);
    assert.equal(Object.hasOwn(JSON.parse(patchRequests[1].options.body), "createdBy"), false);
    assert.equal(Object.hasOwn(JSON.parse(patchRequests[1].options.body), "__v"), false);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

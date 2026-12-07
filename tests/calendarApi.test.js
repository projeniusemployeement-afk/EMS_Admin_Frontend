import test from "node:test";
import assert from "node:assert/strict";
import { adminApi } from "../src/services/api.js";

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
    const originalBody = { title: "Updated event", description: "Updated description", allDay: true };
    const result = await adminApi.request("/calendar/event-id", { method: "PATCH", body: originalBody });
    assert.equal(result.title, "Updated event");
    const patchRequests = requests.filter(request => request.options.method === "PATCH");
    assert.equal(patchRequests.length, 2);
    assert.deepEqual(JSON.parse(patchRequests[1].options.body), originalBody);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

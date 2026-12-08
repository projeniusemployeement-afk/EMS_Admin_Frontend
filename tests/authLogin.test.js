import test from "node:test";
import assert from "node:assert/strict";
import { loginAdmin } from "../src/services/api.js";

test("Admin login returns the authenticated response wrapper and includes cookies", async () => {
  const originalFetch = globalThis.fetch;
  const requests = [];
  globalThis.fetch = async (url, options) => {
    requests.push({ url: String(url), options });
    if (String(url).endsWith("/auth/csrf")) return new Response(JSON.stringify({ data: { csrfToken: "preauth-csrf" } }), { status: 200, headers: { "Content-Type": "application/json" } });
    return new Response(JSON.stringify({ data: { user: { _id: "admin-1", role: "super_admin", status: "active" }, csrfToken: "session-csrf", timeZone: "Asia/Kolkata" } }), { status: 200, headers: { "Content-Type": "application/json" } });
  };
  try {
    const result = await loginAdmin("admin@example.com", "correct-password");
    assert.equal(result.user._id, "admin-1");
    assert.equal(result.csrfToken, "session-csrf");
    assert.equal(result.timeZone, "Asia/Kolkata");
    const login = requests.find(request => request.url.endsWith("/auth/login"));
    assert.equal(login.options.credentials, "include");
    assert.equal(login.options.headers["X-Portal"], "admin");
    assert.deepEqual(JSON.parse(login.options.body), { identifier: "admin@example.com", password: "correct-password", portal: "admin" });
  } finally { globalThis.fetch = originalFetch; }
});

test("Invalid Admin credentials do not emit a global session-expired event", async () => {
  const originalFetch = globalThis.fetch;
  const originalWindow = globalThis.window;
  const events = [];
  globalThis.window = { dispatchEvent: event => events.push(event.type) };
  globalThis.fetch = async url => String(url).endsWith("/auth/csrf")
    ? new Response(JSON.stringify({ data: { csrfToken: "preauth-csrf" } }), { status: 200, headers: { "Content-Type": "application/json" } })
    : new Response(JSON.stringify({ error: { code: "LOGIN_FAILED", message: "The login ID or password is incorrect." } }), { status: 401, headers: { "Content-Type": "application/json" } });
  try {
    await assert.rejects(loginAdmin("admin@example.com", "wrong-password"), error => error.status === 401 && error.code === "LOGIN_FAILED");
    assert.deepEqual(events, []);
  } finally { globalThis.fetch = originalFetch; globalThis.window = originalWindow; }
});

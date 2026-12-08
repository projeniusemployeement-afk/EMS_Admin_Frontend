import { readListPage } from "../utils/apiListUtils.js";

const API_BASE_URL = (import.meta.env?.VITE_API_BASE_URL || "http://localhost:5000/api").replace(/\/$/, "");
let csrfToken = "";

async function fetchApi(url, options) {
  try { return await fetch(url, options); }
  catch (error) {
    if (error instanceof TypeError) throw new Error("Unable to connect to the server. Check your connection and API URL, then try again.");
    throw error;
  }
}

async function readResponse(response, includeMeta = false, responseType = "json", { notifySessionExpiry = true } = {}) {
  if (response.status === 204) return null;
  if (response.ok && responseType === "blob") return response.blob();
  const body = await response.json().catch(() => null);
  if (!response.ok) {
    if (response.status === 401 && notifySessionExpiry) window.dispatchEvent(new CustomEvent("admin-session-expired"));
    const error = new Error(body?.error?.message || `Request failed (${response.status}).`);
    error.code = body?.error?.code;
    error.status = response.status;
    throw error;
  }
  return includeMeta ? body : body?.data ?? null;
}

async function ensureCsrf() {
  if (csrfToken) return csrfToken;
  const data = await readResponse(await fetchApi(`${API_BASE_URL}/auth/csrf`, { credentials: "include", headers: { "X-Portal": "admin" } }));
  csrfToken = data?.csrfToken || "";
  if (!csrfToken) throw new Error("The server did not provide a CSRF token.");
  return csrfToken;
}

async function request(path, { method = "GET", body, headers = {}, retryCsrf = true, includeMeta = false, responseType = "json", notifySessionExpiry = true } = {}) {
  const options = { method, credentials: "include", headers: { "X-Portal": "admin", ...headers } };
  if (body instanceof FormData) options.body = body;
  else if (body !== undefined) { options.headers["Content-Type"] = "application/json"; options.body = JSON.stringify(body); }
  if (!new Set(["GET", "HEAD", "OPTIONS"]).has(method)) options.headers["X-CSRF-Token"] = await ensureCsrf();
  const response = await fetchApi(`${API_BASE_URL}${path}`, options);
  if (response.status === 403 && retryCsrf && !new Set(["GET", "HEAD", "OPTIONS"]).has(method)) {
    const errorBody = await response.clone().json().catch(() => null);
    if (errorBody?.error?.code !== "CSRF_INVALID") return readResponse(response, includeMeta, responseType, { notifySessionExpiry });
    csrfToken = "";
    await ensureCsrf();
    return request(path, { method, body, headers, retryCsrf: false, includeMeta, responseType, notifySessionExpiry });
  }
  return readResponse(response, includeMeta, responseType, { notifySessionExpiry });
}

export async function loginAdmin(loginId, password) {
  await ensureCsrf();
  const data = await request("/auth/login", { method: "POST", body: { identifier: loginId, password, portal: "admin" }, notifySessionExpiry: false });
  csrfToken = data.csrfToken || csrfToken;
  return data;
}
export async function getInitialSetupStatus() { return adminApi.request("/auth/setup-status"); }
export async function registerInitialSuperAdmin(details) {
  const result = await request("/auth/initial-super-admin", { method: "POST", body: details });
  csrfToken = result?.csrfToken || csrfToken;
  return result;
}
export async function getCurrentAdmin() { return (await request("/auth/me"))?.user || null; }
export async function reserveAccountIdentity(role, name) { return request("/users/accounts/identity-preview", { method: "POST", body: { role, name } }); }
export async function logoutAdmin() { try { await request("/auth/logout", { method: "POST" }); } finally { csrfToken = ""; } }
export async function getAll(path, limit = 100) {
  let page = 1, pages = 1, items = [];
  do {
    const result = await request(`${path}${path.includes("?") ? "&" : "?"}page=${page}&limit=${limit}`, { includeMeta: true });
    const listPage = readListPage(result);
    items = items.concat(listPage.items);
    pages = listPage.pages;
    page += 1;
  } while (page <= pages);
  return items;
}
export const adminApi = { request, getAll, createEmployeeAccount: body => request("/users/employees", { method: "POST", body }), correctAttendance: (id, body) => request(`/attendance/${encodeURIComponent(id)}/corrections`, { method: "PATCH", body }), createManualAttendanceCorrection: body => request("/attendance/manual-corrections", { method: "POST", body }), getAttendanceCorrections: id => request(`/attendance/${encodeURIComponent(id)}/corrections`), getAttendanceAuditHistory: query => request(`/attendance/audit-history?${new URLSearchParams(query)}`, { includeMeta: true }), reviewAttendanceCorrectionRequest: (id, body) => request(`/attendance/correction-requests/${encodeURIComponent(id)}/review`, { method: "PATCH", body }), getAttendancePhoto: id => request(`/attendance/${encodeURIComponent(id)}/photo`, { responseType: "blob" }), getEmployeeProfilePhoto: id => request(`/users/employees/${encodeURIComponent(id)}/photo`, { responseType: "blob" }) };

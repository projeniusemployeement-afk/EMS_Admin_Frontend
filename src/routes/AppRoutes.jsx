import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import "../components/common/Pagination/Pagination.css";
import Layout from "../components/common/Layout/Layout.jsx";
import { routeConfig, AccessDenied } from "./routeConfig.js";
import { canAccessPage } from "../utils/permissionUtils.js";
import { readStoredValue, writeStoredValue } from "../services/browserStorage.js";
import { adminApi, getAll, getCurrentAdmin, getInitialSetupStatus, loginAdmin, logoutAdmin, registerInitialSuperAdmin } from "../services/api.js";
import LoginPage from "../page/LoginPage.jsx";
import InitialSetupPage from "../page/InitialSetupPage.jsx";
import { calendarEventRequest } from "../utils/calendarUtils.js";
import { saveAndConfirmSettings } from "../utils/adminSettings.js";
import PageToast from "../components/common/PageToast.jsx";

const normalizeUser = user => user ? ({ ...user, id: user._id || user.id, employeeId: user.employeeId?.toUpperCase(), role: user.role, status: user.status, portal: user.role === "staff" ? "staff-portal" : "admin-portal" }) : null;
const normalizeEmployee = item => ({ ...item, id: item.employeeId?.toUpperCase() || item.id, employeeId: item.employeeId?.toUpperCase() || item.employeeId, status: item.status === "On leave" ? "On leave" : item.status });
function normalizeAttendanceLocation(location) {
  if (typeof location === "string") {
    const coordinates = location.match(/^\s*(-?\d+(?:\.\d+)?)\s*,\s*(-?\d+(?:\.\d+)?)\s*$/);
    return coordinates ? { address: "", coordinates: `${coordinates[1]}, ${coordinates[2]}` } : { address: location.trim(), coordinates: "" };
  }
  if (!location || typeof location !== "object") return { address: "", coordinates: "" };
  const latitude = location.latitude;
  const longitude = location.longitude;
  const hasCoordinates = typeof latitude === "number" && Number.isFinite(latitude) && latitude >= -90 && latitude <= 90 && typeof longitude === "number" && Number.isFinite(longitude) && longitude >= -180 && longitude <= 180;
  return {
    address: typeof location.address === "string" ? location.address.trim() : "",
    coordinates: hasCoordinates ? `${String(location.latitude)}, ${String(location.longitude)}` : ""
  };
}
const normalizeAttendance = item => {
  const location = normalizeAttendanceLocation(item.location);
  return { ...item, employeeId: item.employeeId?.toUpperCase(), checkIn: item.checkIn || item.checkin, checkOut: item.checkOut || item.checkout, rawLocation: item.location, location: location.address || location.coordinates, locationAddress: location.address, locationCoordinates: location.coordinates };
};
const normalizeLeave = item => ({ ...item, employeeId: item.employeeId?.toUpperCase() });
const normalizeEvent = item => ({ ...item, id: item._id || item.id, status: ({ draft: "Draft", scheduled: "Scheduled", published: "Published", cancelled: "Cancelled" })[String(item.status).toLowerCase()] || "Draft" });
const normalizeSettings = value => ({ absenceCutoffTime: value?.absenceCutoffTime || "", morningUpdateEnabled: value?.morningUpdateEnabled ?? false, morningUpdateStartTime: value?.morningUpdateStartTime || "", morningUpdateEndTime: value?.morningUpdateEndTime || "", eveningUpdateEnabled: value?.eveningUpdateEnabled ?? false, eveningUpdateStartTime: value?.eveningUpdateStartTime || "", eveningUpdateEndTime: value?.eveningUpdateEndTime || "" });
const ADMIN_THEME_KEY = "theme-v2";

function landingPathFor(user) {
  return routeConfig.find(route => canAccessPage(user, route.permission.slice(1)))?.path || "/access-denied";
}

export default function AppRoutes() {
  const [account, setAccount] = useState(null);
  const [timeZone, setTimeZone] = useState("Asia/Kolkata");
  const [loading, setLoading] = useState(true);
  const [employees, setEmployees] = useState([]);
  const [attendance, setAttendance] = useState([]);
  const [attendanceLoading, setAttendanceLoading] = useState(false);
  const [leaves, setLeaves] = useState([]);
  const [events, setEvents] = useState([]);
  const [calendarRefreshKey, setCalendarRefreshKey] = useState(0);
  const [calendarLoading, setCalendarLoading] = useState(false);
  const [unreadNotificationCount, setUnreadNotificationCount] = useState(0);
  const [settings, setSettings] = useState({ absenceCutoffTime: "", morningUpdateEnabled: false, morningUpdateStartTime: "", morningUpdateEndTime: "", eveningUpdateEnabled: false, eveningUpdateStartTime: "", eveningUpdateEndTime: "" });
  const [theme, setTheme] = useState(() => readStoredValue(ADMIN_THEME_KEY, "light", value => value === "light" || value === "dark" ? value : null));
  const [selectedEmployee, setSelectedEmployee] = useState(null);
  const [toast, setToast] = useState(null);
  const [path, setPath] = useState(() => window.location.pathname === "/" ? "/home" : window.location.pathname);
  const routePathRef = useRef(path);
  const routeVersionRef = useRef(0);
  if (routePathRef.current !== path) { routePathRef.current = path; routeVersionRef.current += 1; }
  const routeVersion = routeVersionRef.current;
  const [dataError, setDataError] = useState("");
  const [setupRequired, setSetupRequired] = useState(false);
  const [setupStatusLoading, setSetupStatusLoading] = useState(true);
  const [setupStatusError, setSetupStatusError] = useState("");
  const navigate = useCallback(next => { const target = new URL(next, window.location.href); window.history.pushState({}, "", `${target.pathname}${target.search}${target.hash}`); if (routePathRef.current !== target.pathname) { routePathRef.current = target.pathname; routeVersionRef.current += 1; } setToast(null); setPath(target.pathname); window.scrollTo({ top: 0, behavior: "smooth" }); }, []);
  const refreshData = useCallback(async user => {
    const routes = routeConfig.filter(route => canAccessPage(user, route.permission.slice(1)));
    const tasks = [];
    const keys = [];
    const add = (key, promise) => { keys.push(key); tasks.push(promise); };
    if (routes.some(route => route.permission === "/employees")) add("employees", getAll("/users/employees"));
    if (routes.some(route => route.permission === "/reports")) add("report", adminApi.request("/reports/attendance?from=2000-01-01&to=2099-12-31"));
    if (routes.some(route => route.permission === "/dashboard")) add("dashboard", adminApi.request("/dashboard/overview"));
    if (routes.some(route => route.permission === "/leave")) add("leaves", getAll("/leaves"));
    if (routes.some(route => route.permission === "/calendar")) add("events", getAll("/calendar"));
    if (routes.some(route => route.permission === "/settings")) add("settings", adminApi.request("/settings"));
    const results = await Promise.all(tasks);
    const values = Object.fromEntries(keys.map((key, index) => [key, results[index]]));
    if (values.employees) setEmployees(values.employees.map(normalizeEmployee));
    if (values.report?.records) setAttendance(values.report.records.map(normalizeAttendance));
    if (values.report?.employees && !values.employees) setEmployees(values.report.employees.map(normalizeEmployee));
    if (values.dashboard) setDashboardOverview(values.dashboard);
    if (values.leaves) setLeaves(values.leaves.map(normalizeLeave));
    if (values.events) setEvents(values.events.map(normalizeEvent));
    if (values.settings) setSettings(normalizeSettings(values.settings));
  }, []);
  useEffect(() => {
    if (!account || !["/calendar", "/home", "/dashboard", "/reports"].includes(path)) return undefined;
    let active = true;
    let loadingLatest = false;
    const load = async () => {
      if (loadingLatest) return;
      loadingLatest = true;
      const wantsCalendar = ["/calendar", "/home", "/dashboard"].includes(path) && canAccessPage(account, "calendar");
      const wantsReport = path === "/reports" && canAccessPage(account, "reports");
      if (path === "/calendar") setCalendarLoading(true);
      if (wantsReport) setAttendanceLoading(true);
      try {
        const [latestEvents, overview, report, employeeRecords] = await Promise.all([
          wantsCalendar ? getAll("/calendar") : Promise.resolve(null),
          path === "/dashboard" ? adminApi.request(`/dashboard/overview${window.location.search}`) : Promise.resolve(null),
          wantsReport ? adminApi.request("/reports/attendance?from=2000-01-01&to=2099-12-31") : Promise.resolve(null),
          wantsReport && canAccessPage(account, "employees") ? getAll("/users/employees") : Promise.resolve(null)
        ]);
        if (!active) return;
        if (latestEvents) setEvents(latestEvents.map(normalizeEvent));
        if (overview) setDashboardOverview(overview);
        if (report?.records) setAttendance(report.records.map(normalizeAttendance));
        if (report?.employees) setEmployees(report.employees.map(normalizeEmployee));
        if (employeeRecords) setEmployees(employeeRecords.map(normalizeEmployee));
        setDataError("");
      } catch (error) { if (active) setDataError(error.message || "Shared portal data could not be loaded."); }
      finally {
        loadingLatest = false;
        if (active) { setCalendarLoading(false); if (wantsReport) setAttendanceLoading(false); }
      }
    };
    load();
    const timer = ["/calendar", "/reports", "/dashboard"].includes(path) ? window.setInterval(load, 60000) : null;
    window.addEventListener("focus", load);
    return () => { active = false; if (timer) window.clearInterval(timer); window.removeEventListener("focus", load); };
  }, [path, account]);
  const establishSession = useCallback(async (user, sessionTimeZone) => {
    const safeUser = normalizeUser(user);
    if (!safeUser || !["admin", "super_admin"].includes(safeUser.role) || safeUser.status !== "active") throw new Error("This account cannot access the Admin Portal.");
    setAccount(safeUser);
    if (sessionTimeZone) setTimeZone(sessionTimeZone);
    await refreshData(safeUser);
    setDataError("");
    navigate(landingPathFor(safeUser));
  }, [navigate, refreshData]);
  useEffect(() => {
    let active = true;
    getCurrentAdmin().then(user => user && establishSession(user)).catch(error => { if (error.status !== 401) setDataError(error.message); }).finally(() => active && setLoading(false));
    const expire = () => { setAccount(null); if (window.location.pathname !== "/initial-setup") { if (routePathRef.current !== "/login") { routePathRef.current = "/login"; routeVersionRef.current += 1; } setToast(null); setPath("/login"); } setDataError("Your session expired. Sign in again."); };
    const pop = () => { const nextPath = window.location.pathname === "/" ? "/home" : window.location.pathname; if (routePathRef.current !== nextPath) { routePathRef.current = nextPath; routeVersionRef.current += 1; } setToast(null); setPath(nextPath); };
    const click = event => { const link = event.target.closest?.("a[data-admin-link]"); if (!link || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || link.target === "_blank") return; event.preventDefault(); navigate(link.href); };
    window.addEventListener("admin-session-expired", expire); window.addEventListener("popstate", pop); document.addEventListener("click", click);
    return () => { active = false; window.removeEventListener("admin-session-expired", expire); window.removeEventListener("popstate", pop); document.removeEventListener("click", click); };
  }, [establishSession, navigate]);
  useEffect(() => { writeStoredValue(ADMIN_THEME_KEY, theme); }, [theme]);
  useLayoutEffect(() => { setToast(null); setDataError(""); }, [path]);
  const notify = useCallback((type, message, pagePath = path) => {
    if (routeVersionRef.current !== routeVersion || routePathRef.current !== pagePath) return;
    setToast(current => {
      if (routeVersionRef.current !== routeVersion || routePathRef.current !== pagePath) return current;
      if (current?.path === pagePath && current.type === type && current.message === message) return current;
      return { type, message, path: pagePath };
    });
  }, [path, routeVersion]);
  const setNotice = useCallback(message => { if (message) notify("success", message); else setToast(current => current?.path === path ? null : current); }, [notify, path]);
  const canRouteAccess = route => canAccessPage(account, route.permission.slice(1));
  const visibleRoutes = useMemo(() => routeConfig.filter(route => canAccessPage(account, route.permission.slice(1))), [account]);
  const route = routeConfig.find(item => item.path === path);
  const pendingLeaveCount = leaves.filter(item => item.status === "Pending").length;
  const refreshUnreadNotifications = useCallback(async () => {
    if (!account || !canAccessPage(account, "notifications")) { setUnreadNotificationCount(0); return 0; }
    try {
      const result = await adminApi.request("/notifications/unread-count");
      setUnreadNotificationCount(Number(result?.count) || 0);
      return Number(result?.count) || 0;
    } catch { return unreadNotificationCount; }
  }, [account, unreadNotificationCount]);
  useEffect(() => {
    refreshUnreadNotifications();
    if (!account || !canAccessPage(account, "notifications")) return undefined;
    const timer = window.setInterval(refreshUnreadNotifications, 20000);
    return () => window.clearInterval(timer);
  }, [account, refreshUnreadNotifications]);
  const fail = error => { setDataError(error.message || "The request could not be completed."); return false; };
  async function mutate(pathname, method, body, { reportError = true } = {}) { try { const result = await adminApi.request(pathname, { method, body }); setDataError(""); return result; } catch (error) { if (reportError) fail(error); throw error; } }
  async function fetchEmployeeByAccountId(employeeId) {
    const result = await adminApi.request(`/users/employees?q=${encodeURIComponent(employeeId)}&page=1&limit=10`, { includeMeta: true });
    return (result?.data || []).find(item => String(item.employeeId || "").toLowerCase() === String(employeeId || "").toLowerCase()) || null;
  }
  function syncEmployeeAccount(saved, previousRole) {
    if (!canAccessPage(account, "employees")) return;
    if (previousRole === "staff" && saved.role !== "staff") {
      setEmployees(current => current.filter(employee => String(employee.userId) !== String(saved._id) && String(employee.employeeId).toLowerCase() !== String(saved.employeeId).toLowerCase()));
      return;
    }
    if (saved.role !== "staff") return;
    const existing = employees.find(employee => String(employee.userId) === String(saved._id) || String(employee.employeeId).toLowerCase() === String(saved.employeeId).toLowerCase());
    if (!existing) {
      void fetchEmployeeByAccountId(saved.employeeId).then(item => {
        if (item) setEmployees(current => [normalizeEmployee(item), ...current.filter(employee => String(employee._id) !== String(item._id))]);
      }).catch(fail);
      return;
    }
    setEmployees(current => current.map(employee => String(employee._id) !== String(existing._id) ? employee : normalizeEmployee({
      ...employee,
      employeeId: saved.employeeId,
      loginId: saved.loginId,
      userId: saved._id,
      name: saved.name,
      email: saved.email,
      department: saved.department,
      designation: saved.designation,
      joinedDate: saved.joinedDate || "",
      phone: saved.phone || "",
      workLocation: saved.workLocation || "",
      status: employee.status === "On leave" ? "On leave" : saved.status === "active" ? "Active" : "Inactive"
    })));
  }
  async function updateEmployee(item) { try { const saved = await mutate(`/users/employees/${encodeURIComponent(item._id || employees.find(employee => employee.id === item.id)?._id)}`, "PATCH", { ...item, employeeId: item.employeeId || item.id }); setEmployees(current => current.map(employee => employee.id === item.id ? normalizeEmployee(saved) : employee)); setSelectedEmployee(null); notify("success", "Employee details updated."); return true; } catch (error) { notify("error", error.message || "Employee details could not be updated."); return false; } }
  async function reviewLeave(id, status, reason) { try { const saved = await mutate(`/leaves/${id}/review`, "PATCH", { status, reason }); setLeaves(current => current.map(item => item.id === id ? normalizeLeave(saved) : item)); notify("success", `Leave request ${status.toLowerCase()}.`); return true; } catch (error) { notify("error", error.message || "Leave request could not be reviewed."); return false; } }
  async function reviewLeaveCancellation(id, status, reason) { try { const saved = await mutate(`/leaves/${id}/cancellation-review`, "PATCH", { status, reason }); setLeaves(current => current.map(item => item.id === id ? normalizeLeave(saved) : item)); notify("success", `Leave cancellation ${status.toLowerCase()}.`); return true; } catch (error) { notify("error", error.message || "Leave cancellation could not be reviewed."); return false; } }
  async function saveEvent(item, requestKey) { try { const request = calendarEventRequest(item); const saved = await adminApi.request(request.path, { method: request.method, body: request.body, headers: request.method === "POST" && requestKey ? { "Idempotency-Key": requestKey } : {} }); setDataError(""); const normalized = normalizeEvent(saved); setEvents(current => [normalized, ...current.filter(value => value.id !== normalized.id)]); setCalendarRefreshKey(value => value + 1); setNotice(item.status === "Published" ? "Calendar event published." : "Calendar event saved as a draft."); return true; } catch (error) { fail(error); throw error; } }
  async function deleteEvent(id) { try { await mutate(`/calendar/${id}`, "DELETE"); setEvents(current => current.filter(item => item.id !== id)); setCalendarRefreshKey(value => value + 1); notify("success", "Calendar event deleted."); return true; } catch (error) { notify("error", error.message || "Calendar event could not be deleted."); return false; } }
  async function setEventStatus(id, status) { const item = events.find(event => event.id === id); return item ? saveEvent({ ...item, status }) : false; }
  async function updateAccount(id, changes, options = {}) { try {
    if (id === account?.id) { const result = options.onError ? await adminApi.request("/users/me", { method: "PATCH", body: changes }) : await mutate("/users/me", "PATCH", changes); const next = normalizeUser(result.user); setAccount(next); if (options.onError) setDataError(""); return next; }
    const profile = Object.fromEntries(["name", "email", "department", "designation", "joinedDate", "phone", "workLocation", "role"].filter(key => key in changes).map(key => [key, changes[key]]));
    let result = accounts.find(user => user.id === id);
    if (Object.keys(profile).length) result = await mutate(`/users/accounts/${id}`, "PATCH", profile, { reportError: !options.onError });
    if ("permissions" in changes) result = await mutate(`/users/accounts/${id}/permissions`, "PATCH", { permissions: changes.permissions }, { reportError: !options.onError });
    if ("status" in changes) result = await mutate(`/users/accounts/${id}/status`, "PATCH", { status: changes.status }, { reportError: !options.onError });
    const saved = normalizeUser(result);
    setAccounts(current => current.map(user => user.id === id ? saved : user));
    syncEmployeeAccount(saved, accounts.find(user => user.id === id)?.role);
    return saved;
  } catch (error) { options.onError?.(error); return false; } }
  const [accounts, setAccounts] = useState([]);
  const accountSearchRequestRef = useRef(0);
  const [dashboardOverview, setDashboardOverview] = useState(null);
  const [profilePhotoUrl, setProfilePhotoUrl] = useState(null);
  useEffect(() => {
    let active = true; let objectUrl = null;
    if (!account) { setProfilePhotoUrl(null); return undefined; }
    adminApi.request("/users/me/photo", { responseType: "blob" }).then(blob => {
      if (!active || !blob) return;
      objectUrl = URL.createObjectURL(blob); setProfilePhotoUrl(objectUrl);
    }).catch(() => { if (active) setProfilePhotoUrl(null); });
    return () => { active = false; if (objectUrl) URL.revokeObjectURL(objectUrl); };
  }, [account?.id]);
  const searchAccounts = useCallback(async (filters = {}) => {
    const requestId = ++accountSearchRequestRef.current;
    const params = new URLSearchParams(Object.entries(filters).filter(([, value]) => value !== "" && value !== undefined));
    const result = await adminApi.request(`/users/accounts?${params}`, { includeMeta: true });
    const rows = Array.isArray(result?.data) ? result.data.map(normalizeUser) : [];
    const pagination = { pages: result?.pagination?.pages || 1, total: result?.pagination?.total || 0, departments: result?.departments || [] };
    if (requestId === accountSearchRequestRef.current) setAccounts(rows);
    return pagination;
  }, []);
  useEffect(() => {
    if (!account || (!canAccessPage(account, "employees") && !canAccessPage(account, "user-access"))) { accountSearchRequestRef.current += 1; setAccounts([]); return; }
    if (path !== "/employees") return;
    searchAccounts({ page: 1 }).catch(fail);
  }, [account, path, searchAccounts]);
  async function createAccount(item, options = {}) { try { const saved = normalizeUser(await mutate("/users/accounts", "POST", item, { reportError: !options.onError })); setAccounts(current => [saved, ...current]); syncEmployeeAccount(saved); return saved; } catch (error) { options.onError?.(error); return false; } }
  async function createEmployeeAccount(item) { try { const saved = normalizeUser(await mutate("/users/employees", "POST", { ...item, role: "staff", permissions: {} })); setAccounts(current => [saved, ...current]); syncEmployeeAccount(saved); return saved; } catch { return false; } }
  async function resetAccountPassword(id, details, options = {}) { try { await mutate(`/users/accounts/${encodeURIComponent(id)}/password`, "PUT", details, { reportError: !options.onError }); return true; } catch (error) { options.onError?.(error); return false; } }
  async function logout() { try { await logoutAdmin(); } catch (error) { fail(error); } finally { setAccount(null); navigate("/login"); } }
  const uiAccount = account;
  const props = { account: uiAccount, profilePhotoUrl, onProfilePhotoChange: next => { setProfilePhotoUrl(previous => { if (previous) URL.revokeObjectURL(previous); return next; }); }, accounts, searchAccounts, timeZone, employees, attendance, attendanceLoading, leaves, events, calendarLoading, calendarRefreshKey, settings, dashboardOverview, loadDashboardMonth: async month => { navigate(`/dashboard?month=${encodeURIComponent(month)}`); try { const result = await adminApi.request(`/dashboard/overview?month=${encodeURIComponent(month)}`); setDashboardOverview(result); setDataError(""); return result; } catch (error) { setDataError(error.message || "Dashboard data could not be loaded."); throw error; } }, setNotice, notify, setEmployees, setAttendance, setLeaves, saveEvent, deleteEvent, setEventStatus, updateEmployee, reviewLeave, reviewLeaveCancellation, updateAccount, createAccount, createEmployeeAccount, resetAccountPassword, onLogout: logout, selectedEmployee, setSelectedEmployee, navigate, unreadNotificationCount, refreshUnreadNotifications, loadWorkReports: query => { const params = new URLSearchParams(Object.entries(query).filter(([, value]) => value !== "" && value !== undefined)); return adminApi.request(`/work-reports/admin?${params}`, { includeMeta: true }); }, sendWorkSuggestion: async (staffUserId, workDate, message) => { try { const result = await adminApi.request(`/work-reports/admin/${encodeURIComponent(staffUserId)}/${encodeURIComponent(workDate)}/suggestions`, { method: "POST", body: { message } }); notify(result?.notified === false ? "warning" : "success", result?.notified === false ? "Suggestion saved, but the staff notification could not be created." : "Suggestion sent and staff member notified."); return result; } catch (error) { notify("error", error.message || "Suggestion could not be sent."); throw error; } }, setSettings: async value => { const next = { ...(typeof value === "function" ? value(settings) : value) }; if (next.absenceCutoffTime === "") delete next.absenceCutoffTime; const result = await saveAndConfirmSettings((url, options) => adminApi.request(url, { method: options.method, body: options.body }), next); if (!result.saved) { setDataError(result.error); notify("error", result.error || "Settings could not be saved."); return false; } const saved = normalizeSettings(result.saved); setSettings(saved); setDataError(""); notify("success", "Settings saved."); return saved; }, isSuperAdmin: account?.role === "super_admin" };
  const toggleTheme = () => setTheme(current => current === "dark" ? "light" : "dark");
  const refreshSetupStatus = useCallback(async () => {
    setSetupStatusLoading(true);
    setSetupStatusError("");
    try { setSetupRequired(Boolean((await getInitialSetupStatus())?.setupRequired)); }
    catch (error) { setSetupStatusError(error.message || "Could not check first-time setup status."); }
    finally { setSetupStatusLoading(false); }
  }, []);
  useEffect(() => { refreshSetupStatus(); }, [refreshSetupStatus]);
  async function registerFirstAdmin(details) {
    try {
      const result = await registerInitialSuperAdmin(details);
      setSetupRequired(false);
      setSetupStatusError("");
      await establishSession(result.user);
    } catch (error) {
      if (error.code === "SETUP_CLOSED") await refreshSetupStatus();
      throw error;
    }
  }
  if (path === "/initial-setup" && !account) return <InitialSetupPage theme={theme} onToggleTheme={toggleTheme} setupRequired={setupRequired} loading={setupStatusLoading} error={setupStatusError} onRetry={refreshSetupStatus} onRegister={registerFirstAdmin} />;
  if (path === "/login" || !account) return <><LoginPage onLogin={async (id, password) => { const result = await loginAdmin(id, password); return establishSession(result.user, result.timeZone); }} theme={theme} onToggleTheme={toggleTheme} loading={loading} setupRequired={setupRequired} setupStatusLoading={setupStatusLoading} setupStatusError={setupStatusError} onRetrySetupStatus={refreshSetupStatus} />{dataError && <p className="admin-notice" role="alert">{dataError}</p>}</>;
  if (route && !canRouteAccess(route)) return <Layout routes={visibleRoutes} path={path} account={account} profilePhotoUrl={profilePhotoUrl} onLogout={logout} pendingLeaveCount={pendingLeaveCount} unreadNotificationCount={unreadNotificationCount} refreshUnreadNotifications={refreshUnreadNotifications} theme={theme} onToggleTheme={toggleTheme}><AccessDenied account={account} /></Layout>;
  const Page = route ? route.page : AccessDenied;
  return <Layout routes={visibleRoutes} path={path} account={account} profilePhotoUrl={profilePhotoUrl} onLogout={logout} pendingLeaveCount={pendingLeaveCount} unreadNotificationCount={unreadNotificationCount} refreshUnreadNotifications={refreshUnreadNotifications} theme={theme} onToggleTheme={toggleTheme}>{dataError && <div className="admin-alert" role="alert">{dataError}</div>}<Page {...props} /><PageToast toast={toast?.path === path ? toast : null} onDismiss={() => setToast(null)} /></Layout>;
}

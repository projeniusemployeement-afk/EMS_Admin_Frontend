import DashboardPage from "../page/DashboardPage.jsx";
import HomePage from "../page/HomePage.jsx";
import EmployeesPage from "../page/EmployeesPage.jsx";
import AttendancePage from "../page/AttendancePage.jsx";
import AttendanceSummaryPage from "../page/AttendanceSummaryPage.jsx";
import LeavePage from "../page/LeaveManagementPage.jsx";
import CalendarPage from "../page/AdminCalendarPage.jsx";
import NotificationsPage from "../page/AdminNotificationsPage.jsx";
import ReportsPage from "../page/ReportsPage.jsx";
import EmployeeWorkReportsPage from "../page/EmployeeWorkReportsPage.jsx";
import AdminProfilePage from "../page/AdminProfilePage.jsx";
import SettingsPage from "../page/AdminSettingsPage.jsx";
import UserAccessPage from "../page/UserAccessManagementPage.jsx";
import AccessDeniedPage from "../page/AccessDeniedPage.jsx";
import SupportRequestsPage from "../page/SupportRequestsPage.jsx";
export const routeConfig = [{
  path: "/home",
  label: "Home",
  group: "Workspace",
  page: HomePage,
  permission: "/dashboard"
}, {
  path: "/dashboard",
  label: "Dashboard",
  group: "Workspace",
  page: DashboardPage,
  permission: "/dashboard"
}, {
  path: "/employees",
  label: "Employees",
  group: "People",
  page: EmployeesPage,
  permission: "/employees"
}, {
  path: "/attendance",
  label: "Attendance",
  group: "People",
  page: AttendancePage,
  permission: "/attendance"
}, {
  path: "/attendance-summary",
  label: "Attendance Summary",
  group: "People",
  page: AttendanceSummaryPage,
  permission: "/attendance"
}, {
  path: "/leave",
  label: "Leave requests",
  group: "People",
  page: LeavePage,
  permission: "/leave"
}, {
  path: "/calendar",
  label: "Calendar",
  group: "Workspace",
  page: CalendarPage,
  permission: "/calendar"
}, {
  path: "/notifications",
  label: "Notifications",
  group: "Workspace",
  page: NotificationsPage,
  permission: "/notifications"
}, {
  path: "/reports",
  label: "Reports",
  group: "Insights",
  page: ReportsPage,
  permission: "/reports"
}, {
  path: "/work-reports",
  label: "Employee Work Reports",
  group: "Insights",
  page: EmployeeWorkReportsPage,
  permission: "/work-reports"
}, {
  path: "/profile",
  label: "My profile",
  group: "Account",
  page: AdminProfilePage,
  permission: "/profile"
}, {
  path: "/settings",
  label: "Settings",
  group: "Account",
  page: SettingsPage,
  permission: "/settings"
}, {
  path: "/user-access",
  label: "User access",
  group: "Administration",
  page: UserAccessPage,
  permission: "/user-access"
}, {
  path: "/support-requests",
  label: "Support Requests",
  group: "Administration",
  page: SupportRequestsPage,
  permission: "/support-requests"
}];
export const routePages = Object.fromEntries(routeConfig.map(route => [route.path, route.page]));
export const AccessDenied = AccessDeniedPage;

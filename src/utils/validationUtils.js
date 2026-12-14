import { isDateKey } from "./dateUtils.js";
export function validateEmployee(employee, employees = [], excludeId = "") {
  if (!employee.name?.trim()) return "Enter the employee's full name.";
  if (!employee.employeeId?.trim() && !(employee.role === "staff" && !editing)) return "Enter an employee ID.";
  if (!employee.loginId?.trim()) return "Enter a login ID.";
  const employeeId = employee.employeeId?.trim().toLowerCase() || "";
  const loginId = employee.loginId.trim().toLowerCase();
  const duplicate = employees.some(item => item.id !== excludeId && (employeeId && (item.employeeId ?? item.id ?? "").toLowerCase() === employeeId || (item.loginId ?? "").toLowerCase() === loginId));
  return duplicate ? "Employee ID and login ID must be unique." : "";
}
export function validateAccount(account, accounts = [], {
  editing = false
} = {}) {
  if (!account.name?.trim()) return "Enter the account holder's full name.";
  if (!editing && (!account.department?.trim() || account.department === "Other" && !account.customDepartment?.trim())) return "Choose or enter a department.";
  if (!editing && (!account.designation?.trim() || account.designation === "Other" && !account.customDesignation?.trim())) return "Choose or enter a designation.";
  if (!editing && !/^\d{10}$/.test(String(account.phone || "").trim())) return "Enter a valid 10-digit phone number.";
  if (!new Set(["admin", "staff"]).has(account.role)) return "Choose an admin or staff role.";
  if (!editing && account.role === "staff" && !account.joinedDate) return "Choose the employee's date of joining.";
  if (account.joinedDate && !isDateKey(account.joinedDate)) return "Enter a valid date of joining.";
  if (editing && (!account.email?.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(account.email.trim()))) return "Enter a valid work email address.";
  if (editing && accounts.some(item => item.id !== account.id && item.email?.trim().toLowerCase() === account.email.trim().toLowerCase())) return "That work email is already assigned to another account.";
  if (!editing && !account.name.normalize("NFKD").replace(/[\u0300-\u036f]/g, "").trim().split(/\s+/)[0].replace(/[^a-z0-9]/gi, "")) return "Enter a name that can be used to generate the work email.";
  if (!editing && (!account.password || account.password.length < 12 || !/[a-z]/.test(account.password) || !/[A-Z]/.test(account.password) || !/\d/.test(account.password) || !/[^A-Za-z0-9]/.test(account.password))) {
    return "Use at least 12 characters with uppercase, lowercase, a number and a symbol.";
  }
  if (!editing && account.password !== account.confirmPassword) return "Passwords do not match.";
  return "";
}
export function validateLeaveRequest(request) {
  if (!request.employeeId || !request.type || !request.reason?.trim()) return "Leave request details are incomplete.";
  if (!isDateKey(request.startDate) || !isDateKey(request.endDate) || request.endDate < request.startDate) return "Leave dates are invalid.";
  return "";
}

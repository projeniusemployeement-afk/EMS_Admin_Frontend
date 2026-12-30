import { useEffect, useMemo, useState } from "react";
import PageHeader from "../components/common/PageHeader/PageHeader.jsx";
import SearchBar from "../components/common/SearchBar/SearchBar.jsx";
import Modal from "../components/common/Modal/Modal.jsx";
import EmployeeTable from "../components/employees/EmployeeTable/EmployeeTable.jsx";
import EmployeeDetails from "../components/employees/EmployeeDetails/EmployeeDetails.jsx";
import { adminApi } from "../services/api.js";
import { downloadEmployeeCard } from "../components/profile/employeeIdCard.js";
import { downloadReportPdf } from "../utils/reportExportBrowser.js";
import { createCsvBlob } from "../utils/csvExport.js";
import { downloadBlob } from "../utils/pdfExport.js";
import AccountForm from "../components/access/AccountForm/AccountForm.jsx";
import "../components/employees/EmployeeDetails/EmployeeDetails.css";
import "./EmployeesPage.css";

function EmployeesPagination({ page, pages, onPageChange }) {
  const safePages = Math.max(1, Number(pages) || 1), safePage = Math.min(safePages, Math.max(1, Number(page) || 1));
  const numbers = safePages <= 6 ? Array.from({ length: safePages }, (_, i) => i + 1) : safePage <= 4 ? [1, 2, 3, 4, "ellipsis-end", safePages] : safePage >= safePages - 3 ? [1, "ellipsis-start", safePages - 3, safePages - 2, safePages - 1, safePages] : [1, "ellipsis-start", safePage - 1, safePage, safePage + 1, "ellipsis-end", safePages];
  return <nav className="admin-employee-pagination" aria-label="Employee list pagination"><span>Page {safePage} of {safePages}</span><div><button className="admin-button admin-button--secondary" type="button" disabled={safePage <= 1} onClick={() => onPageChange(safePage - 1)}>Previous</button>{numbers.map((n, i) => typeof n === "string" ? <span className="admin-pagination-ellipsis" key={n}>{"…"}</span> : <button key={`${n}-${i}`} className={`admin-button ${n === safePage ? "admin-button--primary" : "admin-button--secondary"}`} type="button" aria-current={n === safePage ? "page" : undefined} onClick={() => onPageChange(n)}>{n}</button>)}<button className="admin-button admin-button--secondary" type="button" disabled={safePage >= safePages} onClick={() => onPageChange(safePage + 1)}>Next</button></div></nav>;
}
export default function EmployeesPage({
  employees,
  updateEmployee,
  selectedEmployee,
  setSelectedEmployee,
  createAccount,
  createEmployeeAccount,
  accounts = [],
  account,
  isSuperAdmin = false,
  notify
}) {
  const canCreateEmployee = isSuperAdmin || account?.permissions?.["user-access"] === true;
  const [search, setSearch] = useState("");
  const [department, setDepartment] = useState("All departments");
  const [status, setStatus] = useState("All statuses");
  const [modal, setModal] = useState("");
  const [editing, setEditing] = useState(null);
  const [creating, setCreating] = useState(false);
  const [joiningMode, setJoiningMode] = useState("");
  const [month, setMonth] = useState("");
  const [year, setYear] = useState("");
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");
  const [page, setPage] = useState(1);
  const pageSize = 10;
  const [photoUrl, setPhotoUrl] = useState("");
  const [photoLoading, setPhotoLoading] = useState(false);
  const [createFeedback, setCreateFeedback] = useState("");
  useEffect(() => { setPage(1); }, [search, department, status, joiningMode, month, year, fromDate, toDate]);
  useEffect(() => { setPage(1); }, [employees.length]);
  useEffect(() => {
    let active = true; let url = "";
    setPhotoUrl("");
    if (modal === "details" && selectedEmployee?._id) {
      setPhotoLoading(true);
      adminApi.getEmployeeProfilePhoto(selectedEmployee._id).then(blob => {
        if (!active) return; url = URL.createObjectURL(blob); setPhotoUrl(url);
      }).catch(() => { if (active) setPhotoUrl(""); }).finally(() => { if (active) setPhotoLoading(false); });
    } else setPhotoLoading(false);
    return () => { active = false; if (url) URL.revokeObjectURL(url); };
  }, [modal, selectedEmployee?._id]);
  async function downloadEmployeeIdCard(employee) {
    if (!employee.joinedDate) throw new Error("Date of Joining is unavailable. Add it to this employee record before generating the card.");
    const photo = await adminApi.getEmployeeProfilePhoto(employee._id);
    const photoUrl = URL.createObjectURL(photo);
    try { await downloadEmployeeCard({ employee: { ...employee, id: employee.employeeId || employee.id }, photoUrl }); }
    finally { URL.revokeObjectURL(photoUrl); }
  }
  const filtered = useMemo(() => employees.filter(item => {
    const joined = item.joinedDate || "";
    const matchesJoiningDate = !joiningMode || (joiningMode === "month" && joined.slice(5, 7) === month && (!year || joined.slice(0, 4) === year)) || (joiningMode === "year" && joined.slice(0, 4) === year) || (joiningMode === "range" && (!fromDate || joined >= fromDate) && (!toDate || joined <= toDate));
    return [item.name, item.id, item.email, item.loginId, item.designation, item.phone].join(" ").toLowerCase().includes(search.toLowerCase()) && (department === "All departments" || item.department === department) && (status === "All statuses" || item.status === status) && matchesJoiningDate;
  }), [employees, search, department, status, joiningMode, month, year, fromDate, toDate]);
  const pageCount = Math.max(1, Math.ceil(filtered.length / pageSize));
  const pageItems = filtered.slice((page - 1) * pageSize, page * pageSize);
  function employeeExportRows() {
    return filtered.map(employee => [employee.name || "", employee.employeeId || employee.id || "", employee.department || "", employee.designation || "", employee.joinedDate || "", employee.status || "", employee.email || "", employee.phone || "", employee.loginId || ""]);
  }
  function exportCsv() {
    const blob = createCsvBlob({
      headers: ["Employee name", "Employee ID", "Department", "Designation", "Joining date", "Employment status", "Email", "Phone", "Login ID"],
      rows: employeeExportRows(),
      metadata: [["Department filter", department], ["Status filter", status], ["Search", search || "None"], ["Employees", filtered.length]]
    });
    downloadBlob(blob, "employee-directory.csv");
    notify?.("success", "Employee directory exported.");
  }
  async function exportPdf() {
    const columns = [
      { header: "Employee name", weight: 1.35 }, { header: "Employee ID", weight: 0.95 }, { header: "Department", weight: 1.15 },
      { header: "Designation", weight: 1.15 }, { header: "Joining date", weight: 0.85 }, { header: "Status", weight: 0.8 },
      { header: "Email", weight: 1.55, fontSize: 7 }, { header: "Phone", weight: 0.9 }, { header: "Login ID", weight: 1.0 }
    ];
    try { await downloadReportPdf({
      title: "Employee Directory",
      subtitle: `${filtered.length} employees | Department: ${department} | Status: ${status}${search ? ` | Search: ${search}` : ""}`,
      orientation: "landscape",
      columns,
      rows: employeeExportRows()
    }, "employee-directory.pdf"); notify?.("success", "Employee directory PDF downloaded."); }
    catch (error) { notify?.("error", error.message || "Employee directory PDF could not be downloaded."); }
  }
  return <>
<PageHeader title="Employees" description="View and manage employee accounts created through User access." actionLabel={canCreateEmployee ? "Create Employee" : undefined} onAction={() => { setCreateFeedback(""); setCreating(true); }} />
  <div className="admin-card">
    <div className="admin-card-header">
      <div>
        <h2>People directory</h2>
        <p>{filtered.length} of {employees.length} employees</p>
      </div>
    </div>
    <div className="admin-card-body">
      {createFeedback && <p className="admin-form-success" role="status">{createFeedback}</p>}
      <div className="admin-employee-toolbar">
        <SearchBar value={search} onChange={setSearch} placeholder="Search name, ID or email" />
        <select className="admin-filter-select" aria-label="Department" value={department} onChange={event => setDepartment(event.target.value)}>
          <option>All departments</option>{[...new Set(employees.map(item => item.department))].map(item =>
          <option key={item}>{item}</option>)}</select>
        <select className="admin-filter-select" aria-label="Employment status" value={status} onChange={event => setStatus(event.target.value)}>
          <option>All statuses</option>
          <option>Active</option>
          <option>On leave</option>
          <option>Inactive</option>
        </select>
        <div className="admin-joining-date-filter">
          <select className="admin-filter-select" aria-label="Joining Date filter mode" value={joiningMode} onChange={event => { setJoiningMode(event.target.value); setMonth(""); setYear(""); setFromDate(""); setToDate(""); }}>
            <option value="">Joining Date: All</option><option value="month">By Month</option><option value="year">By Year</option><option value="range">Custom Date Range</option>
          </select>
          {joiningMode === "month" && <div className="admin-joining-date-values">
            <select className="admin-filter-select" aria-label="Joining month" value={month} onChange={event => setMonth(event.target.value)}><option value="">Choose month</option>{Array.from({ length: 12 }, (_, i) => <option key={i + 1} value={String(i + 1).padStart(2, "0")}>{new Date(2000, i).toLocaleString("en", { month: "long" })}</option>)}</select>
            <select className="admin-filter-select" aria-label="Joining year (optional)" value={year} onChange={event => setYear(event.target.value)}><option value="">Any year</option>{[...new Set(employees.map(item => item.joinedDate?.slice(0, 4)).filter(Boolean))].sort((a,b) => b.localeCompare(a)).map(value => <option key={value}>{value}</option>)}</select>
          </div>}
          {joiningMode === "year" && <select className="admin-filter-select" aria-label="Joining year" value={year} onChange={event => setYear(event.target.value)}><option value="">Choose year</option>{[...new Set(employees.map(item => item.joinedDate?.slice(0, 4)).filter(Boolean))].sort((a,b) => b.localeCompare(a)).map(value => <option key={value}>{value}</option>)}</select>}
          {joiningMode === "range" && <div className="admin-joining-date-values admin-joining-date-values--range"><label className="admin-field">From<input type="date" aria-label="Joining date from" value={fromDate} max={toDate || undefined} onChange={event => setFromDate(event.target.value)} /></label><label className="admin-field">To<input type="date" aria-label="Joining date to" value={toDate} min={fromDate || undefined} onChange={event => setToDate(event.target.value)} /></label></div>}
        </div>
        <div className="admin-employee-export-actions" aria-label="Export employee directory">
          <button className="admin-button admin-button--secondary" type="button" onClick={exportCsv}><svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M12 3v12m-5-5 5 5 5-5M4 17v4h16v-4"/><path d="M3 7h4M3 11h3M3 15h4"/></svg>Export CSV</button>
          <button className="admin-button admin-button--primary" type="button" onClick={exportPdf}><svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M6 3h9l4 4v14H6z"/><path d="M14 3v5h5M9 13h7M9 16h5"/></svg>Download PDF</button>
        </div>
      </div>
      <div className="admin-employee-filter-actions"><button className="admin-button admin-button--secondary" type="button" onClick={() => { setSearch(""); setDepartment("All departments"); setStatus("All statuses"); setJoiningMode(""); setMonth(""); setYear(""); setFromDate(""); setToDate(""); }}>Clear filters</button></div>
      <EmployeeTable employees={pageItems} onView={item => {
          setSelectedEmployee(item);
          setModal("details"); }} />
      <EmployeesPagination page={page} pages={pageCount} onPageChange={setPage} />
    </div>
</div>{modal === "details" && selectedEmployee && <Modal title="Employee details" onClose={() => setModal("")}>
    <EmployeeDetails employee={selectedEmployee} photoUrl={photoUrl} photoLoading={photoLoading} onDownloadIdCard={downloadEmployeeIdCard} />
  </Modal>}{creating && canCreateEmployee && <Modal title="Create Employee" onClose={() => setCreating(false)} wide><AccountForm accounts={accounts} staffOnly onCancel={() => setCreating(false)} onSave={async item => { const saved = await createEmployeeAccount(item); if (!saved) return false; setCreating(false); setCreateFeedback(`Employee account created for ${saved.name}.`); return true; }} /></Modal>}</>;
}

import { useMemo, useState } from "react";
import PageHeader from "../components/common/PageHeader/PageHeader.jsx";
import SearchBar from "../components/common/SearchBar/SearchBar.jsx";
import Modal from "../components/common/Modal/Modal.jsx";
import EmployeeTable from "../components/employees/EmployeeTable/EmployeeTable.jsx";
import EmployeeForm from "../components/employees/EmployeeForm/EmployeeForm.jsx";
import EmployeeDetails from "../components/employees/EmployeeDetails/EmployeeDetails.jsx";
import { adminApi } from "../services/api.js";
import { downloadEmployeeCard } from "../components/profile/employeeIdCard.js";
import { downloadReportPdf } from "../utils/reportExportBrowser.js";
import { createCsvBlob } from "../utils/csvExport.js";
import { downloadBlob } from "../utils/pdfExport.js";
import "../components/employees/EmployeeDetails/EmployeeDetails.css";
export default function EmployeesPage({
  employees,
  updateEmployee,
  selectedEmployee,
  setSelectedEmployee
}) {
  const [search, setSearch] = useState("");
  const [department, setDepartment] = useState("All departments");
  const [status, setStatus] = useState("All statuses");
  const [modal, setModal] = useState("");
  const [editing, setEditing] = useState(null);
  async function downloadEmployeeIdCard(employee) {
    if (!employee.joinedDate) throw new Error("Date of Joining is unavailable. Add it to this employee record before generating the card.");
    const photo = await adminApi.getEmployeeProfilePhoto(employee._id);
    const photoUrl = URL.createObjectURL(photo);
    try { await downloadEmployeeCard({ employee: { ...employee, id: employee.employeeId || employee.id }, photoUrl }); }
    finally { URL.revokeObjectURL(photoUrl); }
  }
  const filtered = useMemo(() => employees.filter(item => [item.name, item.id, item.email, item.loginId, item.designation].join(" ").toLowerCase().includes(search.toLowerCase()) && (department === "All departments" || item.department === department) && (status === "All statuses" || item.status === status)), [employees, search, department, status]);
  function employeeExportRows() {
    return filtered.map(employee => [employee.name || "", employee.employeeId || employee.id || "", employee.department || "", employee.designation || "", employee.joinedDate || "", employee.status || "", employee.email || "", employee.phone || "", employee.loginId || ""]);
  }
  function exportCsv() {
    const blob = createCsvBlob({
      headers: ["Employee name", "Employee ID", "Department", "Designation", "Joining date", "Account status", "Email", "Phone", "Login ID"],
      rows: employeeExportRows(),
      metadata: [["Department filter", department], ["Status filter", status], ["Search", search || "None"], ["Employees", filtered.length]]
    });
    downloadBlob(blob, "employee-directory.csv");
  }
  async function exportPdf() {
    const columns = [
      { header: "Employee name", weight: 1.35 }, { header: "Employee ID", weight: 0.95 }, { header: "Department", weight: 1.15 },
      { header: "Designation", weight: 1.15 }, { header: "Joining date", weight: 0.85 }, { header: "Status", weight: 0.8 },
      { header: "Email", weight: 1.55, fontSize: 7 }, { header: "Phone", weight: 0.9 }, { header: "Login ID", weight: 1.0 }
    ];
    await downloadReportPdf({
      title: "Employee Directory",
      subtitle: `${filtered.length} employees | Department: ${department} | Status: ${status}${search ? ` | Search: ${search}` : ""}`,
      orientation: "landscape",
      columns,
      rows: employeeExportRows()
    }, "employee-directory.pdf");
  }
  return <>
<PageHeader title="Employees" description="View and manage employee accounts created through User access." />
  <div className="admin-card">
    <div className="admin-card-header">
      <div>
        <h2>People directory</h2>
        <p>{filtered.length} of {employees.length} employees</p>
      </div>
    </div>
    <div className="admin-card-body">
      <div className="admin-toolbar">
        <SearchBar value={search} onChange={setSearch} placeholder="Search name, ID or email" />
        <select className="admin-filter-select" value={department} onChange={event => setDepartment(event.target.value)}>
          <option>All departments</option>{[...new Set(employees.map(item => item.department))].map(item =>
          <option key={item}>{item}</option>)}</select>
        <select className="admin-filter-select" value={status} onChange={event => setStatus(event.target.value)}>
          <option>All statuses</option>
          <option>Active</option>
          <option>On leave</option>
          <option>Inactive</option>
        </select>
        <div className="admin-report-downloads" aria-label="Export employee directory">
          <button className="admin-button admin-button--secondary" type="button" onClick={exportCsv}>Download CSV</button>
          <button className="admin-button admin-button--primary" type="button" onClick={exportPdf}>Download PDF</button>
        </div>
      </div>
<EmployeeTable employees={filtered} onView={item => {
          setSelectedEmployee(item);
          setModal("details"); }} />
    </div>
</div>{modal === "details" && selectedEmployee && <Modal title="Employee details" onClose={() => setModal("")}>
    <EmployeeDetails employee={selectedEmployee} onDownloadIdCard={downloadEmployeeIdCard} />
  </Modal>}</>;
}

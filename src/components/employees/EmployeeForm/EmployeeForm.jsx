import { useState } from "react";
import { validateEmployee } from "../../../utils/validationUtils.js";
import "./EmployeeForm.css";
export default function EmployeeForm({
  employee,
  employees,
  onSave,
  onCancel
}) {
  const [form, setForm] = useState(() => ({
    ...employee,
    employeeId: employee.id
  }));
  const [error, setError] = useState("");
  const change = key => event => setForm(current => ({
    ...current,
    [key]: event.target.value
  }));
  function submit(event) {
    event.preventDefault();
    const message = validateEmployee(form, employees, employee?.id);
    if (message) return setError(message);
    onSave({
      ...form,
      id: employee.id,
      employeeId: form.employeeId.trim().toUpperCase(),
      loginId: form.loginId.trim()
    });
  }
  return <form className="admin-form admin-employee-form" onSubmit={submit}>
  <div className="admin-form-grid">
    <label className="admin-field">Full name<input value={form.name} onChange={change("name")} required />
    </label>
    <label className="admin-field">Employee ID<input value={form.employeeId} onChange={change("employeeId")} required readOnly={Boolean(employee)} />
    </label>
    <label className="admin-field">Login ID<input value={form.loginId} onChange={change("loginId")} required />
    </label>
    <label className="admin-field">Work email<input type="email" value={form.email} onChange={change("email")} required />
    </label>
    <label className="admin-field">Department<select value={form.department} onChange={change("department")}>{["Engineering", "People Operations", "Finance", "Customer Success", "Administration", "Sales"].map(item =>
        <option key={item}>{item}</option>)}</select>
    </label>
    <label className="admin-field">Job title<input value={form.designation} onChange={change("designation")} required />
    </label>
    <label className="admin-field">Date of Joining<input type="date" value={form.joinedDate || ""} onChange={change("joinedDate")} /></label>
    <label className="admin-field">Status<select value={form.status} onChange={change("status")}>
        <option>Active</option>
        <option>On leave</option>
        <option>Inactive</option>
      </select>
    </label>
  </div>{error && <div className="admin-form-error" role="alert">{error}</div>}<div className="admin-form-actions">
    <button type="button" className="admin-button admin-button--secondary" onClick={onCancel}>Cancel</button>
    <button className="admin-button admin-button--primary">Save changes</button>
  </div>
</form>;
}

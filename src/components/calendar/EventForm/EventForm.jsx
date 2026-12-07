import { useState } from "react";
import { EVENT_CATEGORIES, validateEventDraft } from "../../../utils/calendarUtils.js";
import Time12HourInput from "../../common/Time12HourInput/Time12HourInput.jsx";
import "./EventForm.css";
export default function EventForm({
  initial = {},
  onSave,
  onCancel
}) {
  const [form, setForm] = useState({
    title: "",
    description: "",
    category: "Company",
    startDate: "",
    endDate: "",
    startTime: "09:00",
    endTime: "10:00",
    allDay: false,
    status: "Draft",
    audience: "All employees",
    ...initial
  });
  const [error, setError] = useState("");
  const set = key => event => setForm({
    ...form,
    [key]: key === "allDay" ? event.target.checked : event.target.value
  });
  function submit(event) {
    event.preventDefault();
    const message = validateEventDraft(form);
    if (message) return setError(message);
    onSave(form);
  }
  return <form className="admin-form admin-event-form" onSubmit={submit}>
  <label className="admin-field">Title<input value={form.title} onChange={set("title")} required />
  </label>
  <div className="admin-form-grid">
    <label className="admin-field">Category<select value={form.category} onChange={set("category")}>{EVENT_CATEGORIES.map(x =>
        <option key={x}>{x}</option>)}</select>
    </label>
    <label className="admin-field">Start date<input type="date" value={form.startDate} onChange={set("startDate")} required />
    </label>
    <label className="admin-field">End date<input type="date" value={form.endDate} onChange={set("endDate")} required />
    </label>
    <label className="admin-field">Start time<Time12HourInput value={form.startTime} aria-label="Event start time" onChange={value => setForm(current => ({ ...current, startTime: value }))} />
    </label>
    <label className="admin-field">End time<Time12HourInput value={form.endTime} aria-label="Event end time" onChange={value => setForm(current => ({ ...current, endTime: value }))} />
    </label>
    <label className="admin-field">Status<select value={form.status} onChange={set("status")}>
        <option>Draft</option>
        <option>Published</option>
      </select>
    </label>
    <label className="admin-field">Audience<input value={form.audience} onChange={set("audience")} />
    </label>
  </div>
  <label className="admin-field">Description<textarea value={form.description} onChange={set("description")} />
  </label>
  <label className="admin-checkbox">
    <input type="checkbox" checked={form.allDay} onChange={set("allDay")} /> Full Day Event</label>{error && <p className="admin-form-error">{error}</p>}<div className="admin-form-actions">
    <button type="button" className="admin-button admin-button--secondary" onClick={onCancel}>Cancel</button>
    <button className="admin-button admin-button--primary">Save event</button>
  </div>
</form>;
}

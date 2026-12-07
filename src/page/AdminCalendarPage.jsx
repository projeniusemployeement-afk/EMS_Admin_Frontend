import { useMemo, useState } from "react";
import PageHeader from "../components/common/PageHeader/PageHeader.jsx";
import { useRef } from "react";
import { useEffect } from "react";
import Modal from "../components/common/Modal/Modal.jsx";
import ConfirmDialog from "../components/common/ConfirmDialog/ConfirmDialog.jsx";
import StatusBadge from "../components/common/StatusBadge/StatusBadge.jsx";
import { calendarTodayState, datesForEvent, EVENT_CATEGORIES, EVENT_STATUSES, eventsForDate, indiaDateKey, moveCalendarMonth, validateEventDraft } from "../utils/calendarUtils.js";
import { toDateKey } from "../utils/dateUtils.js";
import Time12HourInput from "../components/common/Time12HourInput/Time12HourInput.jsx";
import { formatTime12Hour } from "../utils/timeFormat.js";
import "../components/calendar/CalendarGrid/CalendarGrid.css";

const blankEvent = date => ({ title: "", description: "", category: "Company", startDate: date, endDate: date, startTime: "09:00", endTime: "10:00", allDay: false, status: "Draft", audience: "All employees" });

function EventEditor({ initial, onSave, onCancel }) {
  const [form, setForm] = useState(() => initial ? { ...initial } : blankEvent(indiaDateKey()));
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const submitting = useRef(false);
  const creationKey = useRef(globalThis.crypto?.randomUUID?.() || `calendar:${Date.now()}:${Math.random().toString(36).slice(2)}`);
  const today = indiaDateKey();
  const availableStatuses = EVENT_STATUSES.filter(status => status !== "Cancelled" || Boolean(initial?.id || initial?._id));
  const existingStartDate = initial?.id || initial?._id ? initial.startDate : "";
  const scheduleParts = form.scheduledAt ? new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).formatToParts(new Date(form.scheduledAt)).reduce((result, part) => ({ ...result, [part.type]: part.value }), {}) : {};
  const set = key => event => setForm(current => {
    const value = key === "allDay" ? event.target.checked : key === "scheduledAt" && event.target.value ? new Date(`${event.target.value}:00+05:30`).toISOString() : event.target.value;
    return key === "startDate" ? { ...current, startDate: value, endDate: current.endDate < value ? value : current.endDate } : { ...current, [key]: value };
  });
  function setSchedulePart(part, value) {
    const currentParts = form.scheduledAt ? new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).formatToParts(new Date(form.scheduledAt)).reduce((result, item) => ({ ...result, [item.type]: item.value }), {}) : {};
    const date = part === "date" ? value : `${currentParts.year || today.slice(0, 4)}-${currentParts.month || today.slice(5, 7)}-${currentParts.day || today.slice(8, 10)}`;
    const time = part === "time" ? value : `${currentParts.hour || "09"}:${currentParts.minute || "00"}`;
    setForm(current => ({ ...current, scheduledAt: date && time ? new Date(`${date}T${time}:00+05:30`).toISOString() : "" }));
  }
  async function submit(event) {
    event.preventDefault();
    if (submitting.current) return;
    const message = validateEventDraft(form, { existingStartDate });
    if (message) { setError(message); return; }
    submitting.current = true; setSaving(true); setError("");
    try { const saved = await onSave(form, creationKey.current); if (!saved) submitting.current = false; }
    catch (requestError) { setError(requestError.message || "The event could not be saved."); submitting.current = false; }
    finally { setSaving(false); }
  }
  return <form className="admin-form" onSubmit={submit}>
    <div className="admin-form-grid">
      <label className="admin-field admin-field--full">Event title<input value={form.title} maxLength={100} onChange={set("title")} required /></label>
      <label className="admin-field">Category<select value={form.category} onChange={set("category")}>{EVENT_CATEGORIES.map(item => <option key={item}>{item}</option>)}</select></label>
      {form.category === "Other" && <label className="admin-field">Custom category<input value={form.customCategory || ""} onChange={set("customCategory")} required /></label>}
      <label className="admin-field">Start date<input type="date" min={today} value={form.startDate} onChange={set("startDate")} required /></label>
      <label className="admin-field">End date<input type="date" min={form.startDate || today} value={form.endDate} onChange={set("endDate")} required /></label>
      {!form.allDay && <><label className="admin-field">Start time<Time12HourInput value={form.startTime} aria-label="Event start time" onChange={value => setForm(current => ({ ...current, startTime: value }))} /></label><label className="admin-field">End time<Time12HourInput value={form.endTime} aria-label="Event end time" onChange={value => setForm(current => ({ ...current, endTime: value }))} /></label></>}
      <label className="admin-field">Audience<select value={form.audience} onChange={set("audience")}>{["All employees", "Staff", "Organization-wide", "Engineering", "People Operations", "Finance", "Customer Success", "Other"].map(item => <option key={item}>{item}</option>)}</select></label>
      {form.audience === "Other" && <label className="admin-field">Custom audience<input value={form.customAudience || ""} onChange={set("customAudience")} required /></label>}
      <label className="admin-field">Status<select value={form.status} onChange={set("status")}>{availableStatuses.map(status => <option key={status}>{status}</option>)}</select></label>
      {form.status === "Scheduled" && <div className="admin-schedule-fields admin-field--full"><span>Schedule publication</span><div><label className="admin-field">Date<input type="date" min={today} value={scheduleParts.year ? `${scheduleParts.year}-${scheduleParts.month}-${scheduleParts.day}` : ""} onChange={event => setSchedulePart("date", event.target.value)} required /></label><label className="admin-field">Time (IST)<Time12HourInput value={scheduleParts.hour ? `${scheduleParts.hour}:${scheduleParts.minute}` : ""} aria-label="Scheduled publication time" onChange={value => value && setSchedulePart("time", value)} required /></label></div><small>Publishes {form.scheduledAt ? new Intl.DateTimeFormat("en-IN", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Kolkata" }).format(new Date(form.scheduledAt)) : "Select a date and time"} (IST).</small></div>}
      <label className="admin-field admin-field--full">Description<textarea value={form.description} maxLength={600} onChange={set("description")} /></label>
      <label className="admin-field admin-field--full admin-checkbox"><input type="checkbox" checked={form.allDay} onChange={set("allDay")} /> Full Day Event</label>
    </div>
    {error && <p className="admin-form-error">{error}</p>}
    <div className="admin-form-actions"><button className="admin-button admin-button--secondary" type="button" disabled={saving} onClick={onCancel}>Cancel</button><button className="admin-button admin-button--primary" type="submit" disabled={saving}>{saving ? "Saving…" : form.status === "Published" ? "Publish event" : "Save event"}</button></div>
  </form>;
}

export default function AdminCalendarPage({ events, saveEvent, deleteEvent, setEventStatus, settings, calendarLoading = false }) {
  const today = indiaDateKey();
  const protectedPastEvent = item => item.endDate < today;
  const [month, setMonth] = useState(() => { const date = new Date(`${today}T12:00:00`); return new Date(date.getFullYear(), date.getMonth(), 1); });
  const [yearInput, setYearInput] = useState(String(new Date(`${today}T12:00:00`).getFullYear()));
  const [selected, setSelected] = useState(today);
  const [modal, setModal] = useState(false);
  const [editing, setEditing] = useState(null);
  const [confirm, setConfirm] = useState(null);
  const [viewing, setViewing] = useState(null);
  const [savingEvent, setSavingEvent] = useState(false);
  useEffect(() => setYearInput(String(month.getFullYear())), [month]);
  const [categoryFilter, setCategoryFilter] = useState("All Events");
  const visibleEvents = useMemo(() => categoryFilter === "All Events" ? events : events.filter(item => item.category === categoryFilter), [events, categoryFilter]);
  const monthKey = `${month.getFullYear()}-${String(month.getMonth() + 1).padStart(2, "0")}`;
  const days = useMemo(() => {
    const first = new Date(month.getFullYear(), month.getMonth(), 1);
    const offset = settings?.weekStartsMonday === false ? first.getDay() : (first.getDay() + 6) % 7;
    const count = new Date(month.getFullYear(), month.getMonth() + 1, 0).getDate();
    return Array.from({ length: Math.ceil((offset + count) / 7) * 7 }, (_, i) => { const date = new Date(month.getFullYear(), month.getMonth(), i - offset + 1); return { date, key: toDateKey(date), inMonth: date.getMonth() === month.getMonth() }; });
  }, [month, settings?.weekStartsMonday]);
  const selectedEvents = eventsForDate(visibleEvents, selected).sort((a, b) => a.startTime.localeCompare(b.startTime));
  const marked = useMemo(() => { const map = new Map(); for (const item of visibleEvents) for (const key of datesForEvent(item)) { if (!map.has(key)) map.set(key, new Set()); map.get(key).add(item.category.toLowerCase()); } return map; }, [visibleEvents]);
  const upcoming = visibleEvents.filter(item => item.status === "Published" && item.endDate >= today).sort((a, b) => a.startDate.localeCompare(b.startDate)).slice(0, 5);
  const weekdayNames = settings?.weekStartsMonday === false ? ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"] : ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
  function shift(delta) {
    const next = moveCalendarMonth(month, selected, delta);
    setMonth(next.month);
    setSelected(next.selected);
  }
  return <>
    <PageHeader title="Calendar" description="Plan company events, people updates and holidays." />
    {calendarLoading && <p className="admin-empty-inline" role="status">Loading calendar events...</p>}
    <div className="admin-calendar-layout">
      <section className="admin-card">
        <div className="admin-card-header admin-calendar-header"><div className="admin-calendar-month-navigation">
          <button type="button" className="admin-button admin-button--secondary admin-calendar-nav-button" aria-label="Previous month" title="Previous month" onClick={() => shift(-1)}><svg aria-hidden="true" viewBox="0 0 24 24"><path d="m15 18-6-6 6-6" /></svg></button>
          <div className="admin-calendar-month-center"><div className="admin-calendar-month-title-row"><h2>{month.toLocaleDateString("en-US", { month: "long", year: "numeric" })}</h2><button type="button" className="admin-button admin-button--text admin-calendar-today" onClick={() => { const current = calendarTodayState(today); setMonth(current.month); setSelected(current.selected); }}>Today</button></div><div className="admin-calendar-selectors"><label>Month<select aria-label="Calendar month" value={month.getMonth()} onChange={event => { const next = new Date(month.getFullYear(), Number(event.target.value), 1); setMonth(next); setSelected(toDateKey(next)); }}>{["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"].map((name, index) => <option value={index} key={name}>{name}</option>)}</select></label><label>Year<input aria-label="Calendar year" type="number" min="1900" max="9999" value={yearInput} onChange={event => { setYearInput(event.target.value); const year = Number(event.target.value); if (event.target.value.length === 4 && year >= 1900 && year <= 9999) { const next = new Date(year, month.getMonth(), 1); setMonth(next); setSelected(toDateKey(next)); } }} /></label></div><p>Draft and published events</p></div>
          <button type="button" className="admin-button admin-button--secondary admin-calendar-nav-button" aria-label="Next month" title="Next month" onClick={() => shift(1)}><svg aria-hidden="true" viewBox="0 0 24 24"><path d="m9 18 6-6-6-6" /></svg></button>
        </div></div>
        <div className="admin-calendar-grid">{weekdayNames.map(name => <div className="admin-calendar-weekday" key={name}>{name}</div>)}{days.map(({ key, date, inMonth }) => <button type="button" key={key} className={`admin-calendar-day ${inMonth ? "" : "admin-calendar-day--muted"} ${selected === key ? "admin-calendar-day--selected" : ""} ${key === today ? "admin-calendar-day--today" : ""}`} onClick={() => setSelected(key)}><span>{date.getDate()}</span>{[...(marked.get(key) || [])].map(category => <i key={category} className={`admin-calendar-event-dot admin-calendar-event-dot--${category}`} />)}</button>)}</div>
        <div className="admin-calendar-legend"><span><i className="admin-calendar-legend-dot company" /> Company</span><span><i className="admin-calendar-legend-dot holiday" /> Holiday</span><span><i className="admin-calendar-legend-dot meeting" /> Meeting</span><span>{visibleEvents.filter(item => item.startDate.startsWith(monthKey)).length} events this month</span></div>
      </section>
      <section className="admin-card admin-calendar-agenda">
        <div className="admin-card-header"><div><h2>{new Date(`${selected}T12:00:00`).toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric" })}</h2><p>{selectedEvents.length} scheduled event{selectedEvents.length === 1 ? "" : "s"}</p></div><div><select aria-label="Filter events by category" className="admin-filter-select" value={categoryFilter} onChange={event => setCategoryFilter(event.target.value)}><option value="All Events">All Events</option><option value="Company">Company Events</option><option value="Holiday">Holidays</option><option value="Meeting">Meetings</option></select> <button className="admin-button admin-button--primary" disabled={selected < today} onClick={() => { setEditing(null); setModal(true); }}>+ Add</button></div></div>
        <div className="admin-calendar-event-list">{selectedEvents.length ? selectedEvents.map(item => <article className={`admin-event-card admin-event-card--${item.category.toLowerCase()}`} key={item.id}><div className="admin-event-card-top"><StatusBadge>{item.status}</StatusBadge><span className={`admin-event-category admin-event-category--${item.category.toLowerCase()}`}>{item.category === "Other" ? item.customCategory : item.category}</span></div><h3>{item.title}</h3><p>{item.description || "No description added."}</p><small>{item.allDay ? "Full day" : `${formatTime12Hour(item.startTime) || "Time TBD"} – ${formatTime12Hour(item.endTime) || ""}`} · {item.audience === "Other" ? item.customAudience : item.audience}</small><div className="admin-table-actions">{protectedPastEvent(item) ? <button className="admin-button admin-button--text" onClick={() => setViewing(item)}>View</button> : <><button className="admin-button admin-button--text" onClick={() => { setEditing(item); setModal(true); }}>Edit</button><button className="admin-button admin-button--text" onClick={() => setEventStatus(item.id, item.status === "Published" ? "Draft" : "Published")}>{item.status === "Published" ? "Unpublish" : "Publish"}</button><button className="admin-button admin-button--text" onClick={() => setConfirm(item)}>Delete</button></>}</div></article>) : <div className="admin-empty-state"><span className="admin-calendar-empty-icon" aria-hidden="true"><svg viewBox="0 0 24 24"><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M16 3v4M8 3v4M3 10h18M8 14h2M14 14h2"/></svg></span><h3>No matching events this day</h3><p>Change the category filter or choose another date.</p></div>}</div>
      </section>
    </div>
    <section className="admin-card admin-section-gap"><div className="admin-card-header"><div><h2>Upcoming published events</h2><p>Events for the future employee calendar feed.</p></div></div><div className="admin-upcoming-events">{upcoming.length ? upcoming.map(item => <article className="admin-upcoming-event" key={item.id}><time dateTime={item.startDate}>{item.startDate}{item.endDate !== item.startDate ? ` – ${item.endDate}` : ""}</time><span className="admin-upcoming-time">{item.allDay ? "All day" : `${formatTime12Hour(item.startTime) || "—"} – ${formatTime12Hour(item.endTime) || "—"}`}</span><div className="admin-upcoming-event__details"><b>{item.title}</b><small><span className={`admin-event-category admin-event-category--${item.category.toLowerCase()}`}>{item.category === "Other" ? item.customCategory : item.category}</span> · {item.audience === "Other" ? item.customAudience : item.audience}</small>{item.description && <p className="admin-upcoming-event__description">{item.description}</p>}</div><StatusBadge>{item.status}</StatusBadge></article>) : <p className="admin-empty-inline">No upcoming published events.</p>}</div></section>
    <section className="admin-card admin-section-gap"><div className="admin-card-header"><div><h2>All events</h2><p>Manage event visibility and details.</p></div><span>{visibleEvents.length} events</span></div><div className="admin-table-wrap"><table className="admin-table"><thead><tr><th>Event</th><th>Category</th><th>Dates</th><th>Status</th><th>Action</th></tr></thead><tbody>{visibleEvents.map(item => <tr key={item.id}><td><span className="admin-table-primary">{item.title}</span><span className="admin-table-secondary">{item.audience === "Other" ? item.customAudience : item.audience}</span></td><td><span className={`admin-event-category admin-event-category--${item.category.toLowerCase()}`}>{item.category === "Other" ? item.customCategory : item.category}</span></td><td>{item.startDate}{item.endDate !== item.startDate ? ` – ${item.endDate}` : ""}</td><td><StatusBadge>{item.status}</StatusBadge></td><td>{protectedPastEvent(item) ? <button className="admin-button admin-button--text" onClick={() => setViewing(item)}>View</button> : <button className="admin-button admin-button--text" onClick={() => { setEditing(item); setModal(true); }}>Edit</button>}</td></tr>)}</tbody></table></div></section>
    {modal && <Modal title={editing ? "Edit calendar event" : "Create calendar event"} onClose={() => !savingEvent && setModal(false)} wide><EventEditor initial={editing ?? (selected >= today ? blankEvent(selected) : null)} onCancel={() => setModal(false)} onSave={async (item, requestKey) => { setSavingEvent(true); try { const saved = await saveEvent(item, requestKey); if (saved) setModal(false); return saved; } finally { setSavingEvent(false); } }} /></Modal>}
    {viewing && <Modal title="Calendar event details" onClose={() => setViewing(null)}><dl className="admin-event-details">{[['Title', viewing.title], ['Description', viewing.description || 'No description'], ['Category', viewing.category === 'Other' ? viewing.customCategory : viewing.category], ['Audience', viewing.audience === 'Other' ? viewing.customAudience : viewing.audience], ['Start date', viewing.startDate], ['End date', viewing.endDate], ['Time', viewing.allDay ? 'All day' : `${formatTime12Hour(viewing.startTime) || '—'} – ${formatTime12Hour(viewing.endTime) || '—'}`], ['Status', viewing.status], ['Scheduled publication', viewing.scheduledAt ? new Intl.DateTimeFormat('en-IN', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Kolkata' }).format(new Date(viewing.scheduledAt)) : '—']].map(([label, value]) => <div key={label}><dt>{label}</dt><dd className={label === 'Category' ? `admin-event-category admin-event-category--${viewing.category.toLowerCase()}` : undefined}>{value}</dd></div>)}</dl></Modal>}
    {confirm && <ConfirmDialog title="Delete this event?" message={`"${confirm.title}" will be removed from the shared calendar.`} confirmLabel="Delete event" danger onCancel={() => setConfirm(null)} onConfirm={async () => { const deleted = await deleteEvent(confirm.id); if (deleted) setConfirm(null); }} />}
  </>;
}

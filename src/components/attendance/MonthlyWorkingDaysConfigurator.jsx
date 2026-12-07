import { useEffect, useMemo, useState } from "react";
import { adminApi } from "../../services/api.js";
import "./MonthlyWorkingDaysConfigurator.css";

const monthOptions = Array.from({ length: 12 }, (_, index) => ({ value: String(index + 1).padStart(2, "0"), label: new Date(2020, index, 1).toLocaleDateString("en-US", { month: "long" }) }));
const weekdayNames = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

export default function MonthlyWorkingDaysConfigurator({ refreshKey = 0 }) {
  const today = new Date();
  const [month, setMonth] = useState(String(today.getMonth() + 1).padStart(2, "0"));
  const [year, setYear] = useState(today.getFullYear());
  const [workingDates, setWorkingDates] = useState([]);
  const [configuration, setConfiguration] = useState(null);
  const [holidays, setHolidays] = useState([]);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const monthKey = `${year}-${month}`;
  const days = useMemo(() => {
    const count = new Date(year, Number(month), 0).getDate();
    const firstDay = new Date(year, Number(month) - 1, 1).getDay();
    return { count, firstDay, dates: Array.from({ length: count }, (_, index) => `${monthKey}-${String(index + 1).padStart(2, "0")}`) };
  }, [year, month, monthKey]);
  const holidayByDate = useMemo(() => new Map(holidays.map(item => [item.date, item.title])), [holidays]);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setConfiguration(null);
    setWorkingDates([]);
    setHolidays([]);
    setError("");
    setNotice("");
    adminApi.request(`/attendance/working-days/${monthKey}`).then(value => {
      if (!active) return;
      setConfiguration(value.configured ? value : null);
      setWorkingDates(value.workingDates || []);
      setHolidays(value.holidays || []);
    }).catch(reason => { if (active) { setConfiguration(null); setWorkingDates([]); setHolidays([]); setError(reason.message || "Monthly working days could not be loaded."); } }).finally(() => active && setLoading(false));
    return () => { active = false; };
  }, [monthKey, refreshKey]);

  function toggleDate(date) {
    if (holidayByDate.has(date)) return;
    setWorkingDates(current => current.includes(date) ? current.filter(item => item !== date) : [...current, date].sort());
    setNotice("");
  }
  function cancelChanges() {
    setWorkingDates(configuration?.workingDates || []);
    setNotice("");
    setError("");
  }
  async function save() {
    if (configuration && !window.confirm(`Update working dates for ${monthKey}?`)) return;
    setSaving(true);
    setError("");
    setNotice("");
    try {
      const saved = await adminApi.request(`/attendance/working-days/${monthKey}`, { method: "PUT", body: { workingDates } });
      setConfiguration(saved);
      setWorkingDates(saved.workingDates);
      setNotice(configuration ? "Monthly working days updated." : "Monthly working days saved.");
    } catch (reason) { setError(reason.message || "The monthly configuration could not be saved."); }
    finally { setSaving(false); }
  }

  return <section className="admin-card admin-month-working-days">
    <div className="admin-card-header"><div><h2>Monthly Working Days Configuration</h2><p>Select the exact dates employees are expected to work. Published holidays are identified automatically and cannot be selected as working days.</p></div></div>
    <div className="admin-card-body">
      <div className="admin-month-working-toolbar"><label className="admin-field">Month<select value={month} onChange={event => setMonth(event.target.value)}>{monthOptions.map(item => <option key={item.value} value={item.value}>{item.label}</option>)}</select></label><label className="admin-field">Year<select value={year} onChange={event => setYear(Number(event.target.value))}>{Array.from({ length: 301 }, (_, index) => 1900 + index).map(value => <option key={value} value={value}>{value}</option>)}</select></label><div className="admin-month-working-count"><span>Total working days</span><strong>{workingDates.length}</strong></div></div>
      {error && <p className="admin-month-working-message is-error" role="alert">{error}</p>}{notice && <p className="admin-month-working-message is-success" role="status">{notice}</p>}
      {loading ? <p className="admin-empty-inline" role="status">Loading saved configuration…</p> : <>
        <div className="admin-month-working-legend"><span><i />Unselected/non-working day</span><span><i className="is-selected" />Selected working day</span><span><i className="is-weekend" />Weekend</span><span><i className="is-holiday" />Published holiday (locked)</span></div>
        <div className="admin-month-working-calendar" aria-label={`${monthKey} working days calendar`}>
          {weekdayNames.map(day => <b className="weekday" key={day}>{day}</b>)}
          {Array.from({ length: days.firstDay }, (_, index) => <span className="calendar-blank" key={`blank-${index}`} />)}
          {days.dates.map(date => {
            const dateNumber = Number(date.slice(-2));
            const weekday = new Date(year, Number(month) - 1, dateNumber).getDay();
            const holiday = holidayByDate.get(date);
            const selected = workingDates.includes(date);
            return <button type="button" key={date} disabled={Boolean(holiday) || saving} aria-pressed={selected} aria-label={`${date}${holiday ? `, published holiday: ${holiday}, not selectable as a working day` : ""}${weekday === 0 || weekday === 6 ? ", weekend" : ""}${selected ? ", selected working day" : ", not selected"}`} title={`${date}${holiday ? ` · Published holiday: ${holiday}` : ""}${weekday === 0 || weekday === 6 ? " · Weekend" : ""}`} className={`calendar-date${selected ? " is-selected" : ""}${weekday === 0 || weekday === 6 ? " is-weekend" : ""}${holiday ? " is-holiday" : ""}`} onClick={() => toggleDate(date)}><b>{dateNumber}</b>{(weekday === 0 || weekday === 6) && <small>Weekend</small>}{holiday && <small className="holiday-label">Holiday: {holiday}</small>}</button>;
          })}
        </div>
        <div className="admin-month-working-actions"><button type="button" className="admin-button admin-button--secondary" onClick={cancelChanges} disabled={saving}>Cancel</button><button type="button" className="admin-button admin-button--primary" onClick={save} disabled={saving}>{saving ? "Saving…" : configuration ? "Update Configuration" : "Save Configuration"}</button></div>
      </>}
    </div>
  </section>;
}

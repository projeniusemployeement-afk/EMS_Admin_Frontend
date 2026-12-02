import { useMemo } from "react";
import { datesForEvent } from "../../../utils/calendarUtils.js";
import { toDateKey } from "../../../utils/dateUtils.js";
import "./CalendarGrid.css";
export default function CalendarGrid({
  month = new Date(),
  events = [],
  selectedDate,
  onSelectDate,
  weekStartsMonday = true
}) {
  const dates = useMemo(() => {
    const first = new Date(month.getFullYear(), month.getMonth(), 1);
    const offset = (first.getDay() + (weekStartsMonday ? 6 : 0)) % 7;
    const count = new Date(month.getFullYear(), month.getMonth() + 1, 0).getDate();
    const total = Math.ceil((offset + count) / 7) * 7;
    return Array.from({
      length: total
    }, (_, i) => {
      const date = new Date(month.getFullYear(), month.getMonth(), i - offset + 1);
      return {
        date,
        key: toDateKey(date),
        inMonth: date.getMonth() === month.getMonth()
      };
    });
  }, [month, weekStartsMonday]);
  const marked = new Set(events.flatMap(datesForEvent));
  return <div className="admin-calendar-grid">{dates.map(({
      date,
      key,
      inMonth
    }) =>
  <button key={key} className={`admin-calendar-day ${inMonth ? "" : "admin-calendar-day--muted"} ${selectedDate === key ? "admin-calendar-day--selected" : ""}`} onClick={() => onSelectDate?.(key)}>{date.getDate()}{marked.has(key) && <i />}</button>)}</div>;
}

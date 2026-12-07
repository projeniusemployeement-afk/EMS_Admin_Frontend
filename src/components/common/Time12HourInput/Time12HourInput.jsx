import { parseTime12Hour, splitTime12Hour } from "../../../utils/timeFormat.js";

export default function Time12HourInput({ value, onChange, disabled = false, required = false, "aria-label": ariaLabel }) {
  const parts = splitTime12Hour(value);
  function change(time, meridiem) {
    onChange(parseTime12Hour(time, meridiem));
  }
  return <span className="admin-time-12-hour">
    <input type="text" inputMode="numeric" placeholder="hh:mm" aria-label={ariaLabel ? `${ariaLabel} time` : "Time"} pattern="(0[1-9]|1[0-2]):[0-5][0-9]" value={parts.time} disabled={disabled} required={required} onChange={event => change(event.target.value, parts.meridiem)} />
    <select aria-label={ariaLabel ? `${ariaLabel} AM or PM` : "AM or PM"} value={parts.meridiem} disabled={disabled} required={required} onChange={event => change(parts.time, event.target.value)}><option>AM</option><option>PM</option></select>
  </span>;
}

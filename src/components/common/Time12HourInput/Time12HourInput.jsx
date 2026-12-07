import { useEffect, useId, useState } from "react";
import { createTimeInputDraft, isValidTime12Hour, updateTimeInputDraft } from "../../../utils/timeFormat.js";

export default function Time12HourInput({ value, onChange, disabled = false, required = false, "aria-label": ariaLabel }) {
  const external = createTimeInputDraft(value);
  const [draft, setDraft] = useState(external);
  const [focused, setFocused] = useState(false);
  const [invalid, setInvalid] = useState(false);
  const inputId = useId();
  useEffect(() => {
    if (focused) return;
    setDraft(external);
    setInvalid(false);
  }, [value]);
  function updateTime(next) {
    const nextDraft = updateTimeInputDraft(draft, { type: "time", value: next });
    setDraft(nextDraft);
    if (isValidTime12Hour(next)) {
      setInvalid(false);
      onChange(nextDraft.backendValue);
    } else if (!next) { onChange(""); setInvalid(false); }
    else { onChange(undefined); setInvalid(false); }
  }
  function updateMeridiem(next) {
    const nextDraft = updateTimeInputDraft(draft, { type: "meridiem", value: next });
    setDraft(nextDraft);
    if (isValidTime12Hour(draft.time)) onChange(nextDraft.backendValue);
  }
  function finishEditing() {
    setFocused(false);
    if (!isValidTime12Hour(draft.time)) {
      setInvalid(Boolean(draft.time));
      setDraft(external);
      if (required && !draft.time) setInvalid(true);
    } else { setDraft(external); setInvalid(false); }
  }
  return <span className="admin-time-12-hour">
    <input type="text" inputMode="numeric" placeholder="hh:mm" aria-label={ariaLabel ? `${ariaLabel} time` : "Time"} aria-invalid={invalid} aria-describedby={invalid ? `${inputId}-error` : undefined} aria-required={required} maxLength={5} pattern="(0[1-9]|1[0-2]):[0-5][0-9]" value={focused ? draft.time : (external.time || draft.time)} disabled={disabled} required={required} onFocus={() => setFocused(true)} onBlur={finishEditing} onChange={event => updateTime(event.target.value)} />
    <select aria-label={ariaLabel ? `${ariaLabel} AM or PM` : "AM or PM"} value={draft.meridiem} disabled={disabled} required={required} onChange={event => updateMeridiem(event.target.value)}><option>AM</option><option>PM</option></select>
    {invalid && <span className="admin-time-12-hour-error" id={`${inputId}-error`}>Enter a valid time such as 10:35.</span>}
  </span>;
}

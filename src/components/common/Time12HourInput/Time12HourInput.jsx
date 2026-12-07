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
  function updatePart(type, value) {
    const nextDraft = updateTimeInputDraft(draft, { type, value });
    setDraft(nextDraft);
    if (isValidTime12Hour(nextDraft.time)) {
      setInvalid(false);
      onChange(nextDraft.backendValue);
    } else if (!nextDraft.hour && !nextDraft.minute) { onChange(""); setInvalid(false); }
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
      setInvalid(Boolean(draft.hour || draft.minute) || required);
      setDraft(external);
      if (required && !draft.time) setInvalid(true);
    } else { setDraft(external); setInvalid(false); }
  }
  return <span className="admin-time-12-hour" onFocusCapture={() => setFocused(true)} onBlurCapture={event => { if (!event.currentTarget.contains(event.relatedTarget)) finishEditing(); }}>
    <input className="admin-time-12-hour-hour" type="text" inputMode="numeric" placeholder="hh" aria-label={ariaLabel ? `${ariaLabel} hour` : "Hour"} aria-invalid={invalid} aria-describedby={invalid ? `${inputId}-error` : undefined} aria-required={required} maxLength={2} pattern="0?[1-9]|1[0-2]" value={focused ? draft.hour : (external.hour || draft.hour)} disabled={disabled} required={required} onFocus={event => event.currentTarget.select()} onChange={event => updatePart("hour", event.target.value)} />
    <span className="admin-time-12-hour-separator" aria-hidden="true">:</span>
    <input className="admin-time-12-hour-minute" type="text" inputMode="numeric" placeholder="mm" aria-label={ariaLabel ? `${ariaLabel} minute` : "Minute"} aria-invalid={invalid} aria-describedby={invalid ? `${inputId}-error` : undefined} aria-required={required} maxLength={2} pattern="[0-5][0-9]" value={focused ? draft.minute : (external.minute || draft.minute)} disabled={disabled} required={required} onFocus={event => event.currentTarget.select()} onChange={event => updatePart("minute", event.target.value)} />
    <select aria-label={ariaLabel ? `${ariaLabel} AM or PM` : "AM or PM"} value={draft.meridiem} disabled={disabled} required={required} onChange={event => updateMeridiem(event.target.value)}><option>AM</option><option>PM</option></select>
    {invalid && <span className="admin-time-12-hour-error" id={`${inputId}-error`}>Enter a valid time such as 10:35.</span>}
  </span>;
}

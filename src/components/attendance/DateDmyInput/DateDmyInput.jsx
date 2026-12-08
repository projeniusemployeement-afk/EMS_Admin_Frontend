import { useEffect, useRef, useState } from "react";
import { formatDateDMY, isDateKey } from "../../../utils/dateUtils.js";
import "./DateDmyInput.css";

function parseDmy(value) {
  const match = value.match(/^(\d{2})-(\d{2})-(\d{4})$/);
  if (!match) return "";
  const key = `${match[3]}-${match[2]}-${match[1]}`;
  return isDateKey(key) ? key : "";
}

export default function DateDmyInput({ value = "", onChange, onValidityChange, required = false, min, max, ariaLabel }) {
  const [draft, setDraft] = useState(value ? formatDateDMY(value) : "");
  const textRef = useRef(null);
  const pickerRef = useRef(null);
  useEffect(() => { setDraft(value ? formatDateDMY(value) : ""); }, [value]);
  function updateDraft(next) {
    setDraft(next);
    const parsed = parseDmy(next);
    const empty = !next.trim();
    onValidityChange?.(Boolean(parsed || empty && !required));
    textRef.current?.setCustomValidity(parsed || empty && !required ? "" : "Enter a valid date in DD-MM-YYYY format.");
    if (parsed || empty && !required) onChange(parsed);
  }
  function openPicker() {
    if (typeof pickerRef.current?.showPicker === "function") pickerRef.current.showPicker();
    else pickerRef.current?.click();
  }
  return <span className="admin-dmy-date-input">
    <input ref={textRef} className="admin-dmy-date-text" type="text" inputMode="numeric" placeholder="DD-MM-YYYY" aria-label={ariaLabel} autoComplete="off" value={draft} required={required} pattern="\d{2}-\d{2}-\d{4}" onChange={event => updateDraft(event.target.value)} onBlur={() => { if (draft && !parseDmy(draft)) textRef.current?.reportValidity(); }} />
    <button type="button" className="admin-dmy-date-picker-button" aria-label={`Choose ${ariaLabel || "date"}`} onClick={openPicker}><svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3.5" y="5" width="17" height="16" rx="2"/><path d="M7.5 3v4M16.5 3v4M4 9h16M7 12h.01M12 12h.01M17 12h.01M7 16h.01M12 16h.01"/></svg></button>
    <input ref={pickerRef} className="admin-dmy-date-native" type="date" tabIndex="-1" aria-hidden="true" value={value} min={min} max={max} onChange={event => { setDraft(event.target.value ? formatDateDMY(event.target.value) : ""); textRef.current?.setCustomValidity(""); onValidityChange?.(Boolean(event.target.value || !required)); onChange(event.target.value); }} />
  </span>;
}

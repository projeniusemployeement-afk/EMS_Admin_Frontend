import { useEffect, useRef } from "react";
import "./Modal.css";
export default function Modal({
  title,
  children,
  onClose,
  wide = false
}) {
  const dialogRef = useRef(null);
  const closeRef = useRef(onClose);
  useEffect(() => {
    closeRef.current = onClose;
  }, [onClose]);
  useEffect(() => {
    const previousFocus = document.activeElement;
    const dialog = dialogRef.current;
    const focusable = () => [...dialog.querySelectorAll('button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), a[href], [tabindex]:not([tabindex="-1"])')];
    (focusable()[0] ?? dialog).focus();
    const onKeyDown = event => {
      if (event.key === "Escape") closeRef.current();
      if (event.key !== "Tab") return;
      const items = focusable();
      if (!items.length) {
        event.preventDefault();
        dialog.focus();
        return;
      }
      if (event.shiftKey && document.activeElement === items[0]) {
        event.preventDefault();
        items.at(-1).focus();
      } else if (!event.shiftKey && document.activeElement === items.at(-1)) {
        event.preventDefault();
        items[0].focus();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      if (previousFocus?.isConnected) previousFocus.focus();
    };
  }, []);
  return <div className="admin-modal-backdrop" onMouseDown={event => {
    if (event.target === event.currentTarget) onClose();
  }}>
<section ref={dialogRef} className={`admin-modal ${wide ? "admin-modal--wide" : ""}`} role="dialog" tabIndex="-1" aria-modal="true" aria-label={title}>
  <header className="admin-modal-header">
    <h2>{title}</h2>
    <button type="button" aria-label="Close dialog" onClick={onClose}>×</button>
  </header>
  <div className="admin-modal-content">{children}</div>
</section>
</div>;
}

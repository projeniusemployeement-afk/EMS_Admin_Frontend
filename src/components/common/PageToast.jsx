import { useEffect } from "react";
import "./PageToast.css";

function StatusIcon({ type }) {
  if (type === "success") return <path d="m5 12 4 4L19 6" />;
  if (type === "error") return <><path d="m7 7 10 10M17 7 7 17" /></>;
  if (type === "warning") return <><path d="M12 8v5m0 3h.01" /><path d="m10.3 3.8-8 14a1.4 1.4 0 0 0 1.2 2.1h17a1.4 1.4 0 0 0 1.2-2.1l-8-14a1.9 1.9 0 0 0-3.4 0Z" /></>;
  return <><circle cx="12" cy="12" r="9" /><path d="M12 11v5m0-8h.01" /></>;
}

export default function PageToast({ toast, onDismiss }) {
  useEffect(() => {
    if (!toast) return undefined;
    const timer = window.setTimeout(onDismiss, 2500);
    return () => window.clearTimeout(timer);
  }, [toast]);
  if (!toast) return null;
  const type = ["success", "error", "warning", "info"].includes(toast.type) ? toast.type : "info";
  return <div className={`admin-page-toast is-${type}`} role={type === "error" ? "alert" : "status"} aria-live={type === "error" ? "assertive" : "polite"}>
    <span className="admin-page-toast__icon" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><StatusIcon type={type} /></svg></span>
    <span className="admin-page-toast__message">{toast.message}</span>
    <button type="button" aria-label="Dismiss notification" onClick={onDismiss}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m6 6 12 12M18 6 6 18" /></svg></button>
  </div>;
}

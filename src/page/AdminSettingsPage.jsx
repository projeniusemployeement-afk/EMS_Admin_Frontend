import PageHeader from "../components/common/PageHeader/PageHeader.jsx";
import { useEffect, useState } from "react";
import { ADMIN_PAGES } from "../utils/permissionUtils.js";
import MonthlyWorkingDaysConfigurator from "../components/attendance/MonthlyWorkingDaysConfigurator.jsx";
import Time12HourInput from "../components/common/Time12HourInput/Time12HourInput.jsx";
import { formatTime12Hour } from "../utils/timeFormat.js";
import { validateWorkReportSettings } from "../utils/adminSettings.js";
import "../components/access/PagePermissions/PagePermissions.css";
export default function AdminSettingsPage({
  settings,
  setSettings,
  setNotice,
  notify,
  account,
  calendarRefreshKey = 0
}) {
  const [reportDraft, setReportDraft] = useState(() => ({ morningUpdateEnabled: settings.morningUpdateEnabled ?? false, morningUpdateStartTime: settings.morningUpdateStartTime || "", morningUpdateEndTime: settings.morningUpdateEndTime || "", eveningUpdateEnabled: settings.eveningUpdateEnabled ?? false, eveningUpdateStartTime: settings.eveningUpdateStartTime || "", eveningUpdateEndTime: settings.eveningUpdateEndTime || "" }));
  const [reportSaving, setReportSaving] = useState(false);
  const [reportError, setReportError] = useState("");
  useEffect(() => setReportDraft({ morningUpdateEnabled: settings.morningUpdateEnabled ?? false, morningUpdateStartTime: settings.morningUpdateStartTime || "", morningUpdateEndTime: settings.morningUpdateEndTime || "", eveningUpdateEnabled: settings.eveningUpdateEnabled ?? false, eveningUpdateStartTime: settings.eveningUpdateStartTime || "", eveningUpdateEndTime: settings.eveningUpdateEndTime || "" }), [settings]);
  async function changeAbsenceCutoff(value) {
    if (!value) return;
    try {
      const savedSettings = await setSettings(current => ({ ...current, absenceCutoffTime: value }));
      if (savedSettings) setNotice("Shared staff check-in deadline saved.");
      else notify?.("error", "The check-in deadline could not be saved. Choose a valid time and retry.");
    } catch (error) { notify?.("error", error.message || "The check-in deadline could not be saved. Try again."); }
  }
  async function saveWorkReportSettings() {
    setReportError("");
    const validationError = validateWorkReportSettings(reportDraft);
    if (validationError) { setReportError(validationError); notify?.("warning", validationError); return; }
    setReportSaving(true);
    try {
      const savedSettings = await setSettings(current => ({ ...current, ...reportDraft }));
      if (!savedSettings) { setReportError("Daily Work Report timings could not be saved. Check the time ranges and try again."); return; }
      setReportDraft({ morningUpdateEnabled: savedSettings.morningUpdateEnabled, morningUpdateStartTime: savedSettings.morningUpdateStartTime, morningUpdateEndTime: savedSettings.morningUpdateEndTime, eveningUpdateEnabled: savedSettings.eveningUpdateEnabled, eveningUpdateStartTime: savedSettings.eveningUpdateStartTime, eveningUpdateEndTime: savedSettings.eveningUpdateEndTime });
      setNotice("Daily Work Report timings saved.");
    } catch (error) { setReportError(error.message || "Daily Work Report timings could not be saved. Try again."); notify?.("error", error.message || "Daily Work Report timings could not be saved. Try again."); }
    finally { setReportSaving(false); }
  }
  function changeReportSetting(key, value) { setReportDraft(current => ({ ...current, [key]: value })); }
  const allowed = account.role === "super_admin" ? ADMIN_PAGES : ADMIN_PAGES.filter(page => account.permissions?.[page.id]);
  return <>
  <PageHeader title="Settings" description="Manage workspace preferences and configuration." />
  <div className="admin-settings-stack">
    <section className="admin-card admin-settings-attendance">
      <div className="admin-card-header"><div><h2>Attendance Check-in Deadline Time</h2><p>Configure the daily check-in deadline and automatic employee absence policy.</p></div></div>
      <div className="admin-card-body"><label className="admin-field">Mark employees absent after<Time12HourInput value={settings.absenceCutoffTime ?? ""} aria-label="Staff check-in deadline" onChange={changeAbsenceCutoff} /><small>This shared IST deadline controls Staff check-in access and automatic absence. Approved leave is exempt.</small></label></div>
    </section>
    <section className="admin-card admin-work-report-settings">
      <div className="admin-card-header"><div><h2>Work Report Configuration</h2><p>Set the shared submission windows used by Staff Portal. Times are interpreted in India Standard Time (IST).</p></div></div>
      <div className="admin-work-report-window-grid">
        {[{ type: "morning", label: "Morning Update" }, { type: "evening", label: "Evening Update" }].map(({ type, label }) => {
          const prefix = `${type}Update`;
          return <section className="admin-work-report-window" key={type} aria-labelledby={`${type}-window-title`}>
            <h3 id={`${type}-window-title`}>{label}</h3>
            <label className="admin-work-report-enabled"><span><b>Enable {label}</b><small>Staff can submit only during this window.</small></span><input type="checkbox" checked={Boolean(reportDraft[`${prefix}Enabled`])} onChange={event => changeReportSetting(`${prefix}Enabled`, event.target.checked)} /></label>
            <div className="admin-work-report-time-fields"><label className="admin-field">Submission starts<Time12HourInput value={reportDraft[`${prefix}StartTime`]} aria-label={`${label} submission starts`} disabled={!reportDraft[`${prefix}Enabled`]} onChange={value => changeReportSetting(`${prefix}StartTime`, value)} /></label><label className="admin-field">Submission ends<Time12HourInput value={reportDraft[`${prefix}EndTime`]} aria-label={`${label} submission ends`} disabled={!reportDraft[`${prefix}Enabled`]} onChange={value => changeReportSetting(`${prefix}EndTime`, value)} /></label></div>
            <p>Saved window: {settings[`${prefix}Enabled`] && settings[`${prefix}StartTime`] && settings[`${prefix}EndTime`] ? `${formatTime12Hour(settings[`${prefix}StartTime`])}–${formatTime12Hour(settings[`${prefix}EndTime`])} IST` : "Disabled"}</p>
          </section>;
        })}
      </div>
      {reportError && <p className="admin-form-error" role="alert">{reportError}</p>}<div className="admin-work-report-save"><button type="button" className="admin-button admin-button--primary" disabled={reportSaving} onClick={saveWorkReportSettings}>{reportSaving ? "Saving…" : "Save Daily Work Report timings"}</button></div>
    </section>
    <MonthlyWorkingDaysConfigurator refreshKey={calendarRefreshKey} />
    <section className="admin-card admin-settings-access">
      <div className="admin-card-header">
        <div>
          <h2>Account and page access</h2>
          <p>Role assignments are managed by an authorized Super Admin.</p>
        </div>
      </div>
      <div className="admin-card-body">
        <div className="admin-settings-account">
          <span>
            <b>{account.name}</b>
            <small>{account.loginId} · {account.role.replaceAll("_", " ")}</small>
          </span>
          <span className="admin-role-chip">{account.role === "super_admin" ? "Full access" : `${allowed.length} page permissions`}</span>
        </div>
        <div className="admin-settings-page-list">{allowed.map(page =>
          <span key={page.id}>{page.label}</span>)}</div>
      </div>
    </section>
  </div>
</>;
}

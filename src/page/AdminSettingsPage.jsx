import PageHeader from "../components/common/PageHeader/PageHeader.jsx";
import { useEffect, useState } from "react";
import { ADMIN_PAGES } from "../utils/permissionUtils.js";
import MonthlyWorkingDaysConfigurator from "../components/attendance/MonthlyWorkingDaysConfigurator.jsx";
import Time12HourInput from "../components/common/Time12HourInput/Time12HourInput.jsx";
import { formatTime12Hour } from "../utils/timeFormat.js";
import "../components/access/PagePermissions/PagePermissions.css";
export default function AdminSettingsPage({
  settings,
  setSettings,
  setNotice,
  account,
  calendarRefreshKey = 0
}) {
  const [reportDraft, setReportDraft] = useState(() => ({ morningUpdateEnabled: settings.morningUpdateEnabled ?? false, morningUpdateStartTime: settings.morningUpdateStartTime || "", morningUpdateEndTime: settings.morningUpdateEndTime || "", eveningUpdateEnabled: settings.eveningUpdateEnabled ?? false, eveningUpdateStartTime: settings.eveningUpdateStartTime || "", eveningUpdateEndTime: settings.eveningUpdateEndTime || "" }));
  const [reportSaving, setReportSaving] = useState(false);
  useEffect(() => setReportDraft({ morningUpdateEnabled: settings.morningUpdateEnabled ?? false, morningUpdateStartTime: settings.morningUpdateStartTime || "", morningUpdateEndTime: settings.morningUpdateEndTime || "", eveningUpdateEnabled: settings.eveningUpdateEnabled ?? false, eveningUpdateStartTime: settings.eveningUpdateStartTime || "", eveningUpdateEndTime: settings.eveningUpdateEndTime || "" }), [settings]);
  function change(key, value) {
    setSettings(current => ({
      ...current,
      [key]: value
    }));
    setNotice("Settings saved to your account.");
  }
  async function changeAbsenceCutoff(value) {
    if (!value) { setNotice("Select a valid staff check-in deadline."); return; }
    const saved = await setSettings(current => ({ ...current, absenceCutoffTime: value }));
    setNotice(saved ? "Shared staff check-in deadline saved." : "The check-in deadline could not be saved. Choose a valid time and retry.");
  }
  async function saveWorkReportSettings() {
    setReportSaving(true);
    const saved = await setSettings(current => ({ ...current, ...reportDraft }));
    setReportSaving(false);
    setNotice(saved ? "Daily Work Report timings saved." : "Daily Work Report timings could not be saved. Check the time ranges and try again.");
  }
  function changeReportSetting(key, value) { setReportDraft(current => ({ ...current, [key]: value })); }
  const allowed = account.role === "super_admin" ? ADMIN_PAGES : ADMIN_PAGES.filter(page => account.permissions?.[page.id]);
  return <>
  <PageHeader title="Settings" description="Manage workspace preferences and configuration." />
  <div className="admin-settings-stack">
    <section className="admin-card admin-settings-preferences">
      <div className="admin-card-header">
        <div>
          <h2>Workspace preferences</h2>
          <p>Personalize your Admin Portal experience.</p>
        </div>
      </div>
      <div className="admin-settings-list">
        <label>
          <span>
            <b>Week starts on Monday</b>
            <small>Use Monday as the first day in calendar views.</small>
          </span>
          <input type="checkbox" checked={Boolean(settings.weekStartsMonday)} onChange={event => change("weekStartsMonday", event.target.checked)} />
        </label>
        <label>
          <span>
            <b>Leave review reminders</b>
            <small>Show pending request counts in admin views.</small>
          </span>
          <input type="checkbox" checked={Boolean(settings.leaveReviewReminders)} onChange={event => change("leaveReviewReminders", event.target.checked)} />
        </label>
        <label>
          <span>
            <b>Default attendance start</b>
            <small>Default start time shown in attendance settings.</small>
          </span>
          <Time12HourInput value={settings.defaultAttendanceTime ?? "09:00"} aria-label="Default attendance start" onChange={value => value && change("defaultAttendanceTime", value)} />
        </label>
      </div>
    </section>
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
      <div className="admin-work-report-save"><button type="button" className="admin-button admin-button--primary" disabled={reportSaving} onClick={saveWorkReportSettings}>{reportSaving ? "Saving…" : "Save Daily Work Report timings"}</button></div>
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

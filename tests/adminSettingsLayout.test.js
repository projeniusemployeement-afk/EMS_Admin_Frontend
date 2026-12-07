import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const read = path => readFileSync(new URL(path, import.meta.url), "utf8");

test("Settings omits only the three requested Workspace Preferences controls and keeps core settings", () => {
  const page = read("../src/page/AdminSettingsPage.jsx");
  assert.doesNotMatch(page, /Week starts on Monday|Leave review reminders|Default attendance start|admin-settings-preferences/);
  assert.match(page, /Attendance Check-in Deadline Time/);
  assert.match(page, /changeAbsenceCutoff/);
  assert.match(page, /Work Report Configuration/);
  assert.match(page, /saveWorkReportSettings/);
  assert.match(page, /validateWorkReportSettings/);
  assert.match(page, /reportError/);
  assert.match(page, /setReportDraft\(\{ morningUpdateEnabled: savedSettings/);
});

test("shared 12-hour controls use compact fixed widths and do not stretch the AM/PM select", () => {
  const css = read("../src/components/access/PagePermissions/PagePermissions.css");
  assert.match(css, /\.admin-time-12-hour\s*\{[^}]*display:inline-flex;[^}]*flex:0 0 auto;[^}]*width:max-content/s);
  assert.match(css, /\.admin-time-12-hour select\s*\{[^}]*flex:0 0 82px;[^}]*width:82px;[^}]*max-width:90px/s);
  assert.match(css, /@media\(max-width:420px\)[\s\S]*?\.admin-time-12-hour select[^}]*width:75px/);
});

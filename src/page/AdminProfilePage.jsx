import { useEffect, useRef, useState } from "react";
import PageHeader from "../components/common/PageHeader/PageHeader.jsx";
import "../components/employees/EmployeeDetails/EmployeeDetails.css";
import { adminApi } from "../services/api.js";
import { downloadEmployeeCard } from "../components/profile/employeeIdCard.js";
import ConfirmDialog from "../components/common/ConfirmDialog/ConfirmDialog.jsx";
import { ADMIN_PROFILE_MESSAGE_TIMEOUT_MS, clearScheduledMessage, scheduleAutoDismiss, schedulePhotoErrorDismiss, togglePasswordVisibility, validateAdminPassword, validateAdminProfile } from "../utils/adminProfileValidation.js";
import { getDisplayedProfilePhotoUrl, prepareProfilePhoto, releaseProfilePhotoPreview } from "../utils/profilePhotoPreview.js";
import "./AdminProfilePage.css";
export default function AdminProfilePage({
  account,
  profilePhotoUrl,
  onProfilePhotoChange,
  updateAccount,
  setNotice,
  notify
}) {
  const [form, setForm] = useState({
    name: account.name,
    email: account.email ?? "",
    department: account.department ?? "",
    designation: account.designation ?? ""
  });
  const [saved, setSaved] = useState(false);
  const [previewUrl, setPreviewUrl] = useState(null);
  const [pendingPhoto, setPendingPhoto] = useState(null);
  const [photoError, setPhotoError] = useState("");
  const [cameraOpen, setCameraOpen] = useState(false);
  const [photoBusy, setPhotoBusy] = useState(false);
  const [passwordForm, setPasswordForm] = useState({ currentPassword: "", newPassword: "", confirmPassword: "" });
  const [passwordMessage, setPasswordMessage] = useState("");
  const [passwordMessageType, setPasswordMessageType] = useState("error");
  const [passwordErrors, setPasswordErrors] = useState({});
  const [passwordTouched, setPasswordTouched] = useState({});
  const [passwordVisibility, setPasswordVisibility] = useState({ currentPassword: false, newPassword: false, confirmPassword: false });
  const [profileErrors, setProfileErrors] = useState({});
  const [profileError, setProfileError] = useState("");
  const [removeConfirmOpen, setRemoveConfirmOpen] = useState(false);
  const fileRef = useRef(null);
  const videoRef = useRef(null);
  const streamRef = useRef(null);
  const canvasRef = useRef(null);
  const timersRef = useRef({});
  useEffect(() => () => { streamRef.current?.getTracks().forEach(track => track.stop()); }, []);
  useEffect(() => () => releaseProfilePhotoPreview(previewUrl), [previewUrl]);
  useEffect(() => () => Object.values(timersRef.current).forEach(clearTimeout), []);
  function clearMessageTimer(key) { clearScheduledMessage(timersRef.current, key); }
  function temporaryMessage(setter, key, message, duration = ADMIN_PROFILE_MESSAGE_TIMEOUT_MS) {
    scheduleAutoDismiss(setter, timersRef.current, key, message, "", duration);
  }
  function showNotice(message) { if (!setNotice) return; temporaryMessage(setNotice, "notice", message); }
  function showPhotoError(message) { schedulePhotoErrorDismiss(setPhotoError, timersRef.current, "photo-error", message); }
  function showPasswordMessage(message, type = "error") { setPasswordMessageType(type); temporaryMessage(setPasswordMessage, "password-message", message, type === "success" ? ADMIN_PROFILE_MESSAGE_TIMEOUT_MS : 5000); }
  function choosePhoto(file) {
    if (!file) return;
    clearMessageTimer("photo-error");
    setPhotoError("");
    const selection = prepareProfilePhoto(file);
    if (previewUrl) releaseProfilePhotoPreview(previewUrl);
    if (selection.error) {
      setPendingPhoto(null); setPreviewUrl(null);
      if (fileRef.current) fileRef.current.value = "";
      showPhotoError(selection.error);
      return;
    }
    setPendingPhoto(selection.file);
    setPreviewUrl(selection.previewUrl);
  }
  function handlePhotoSelection(event) {
    choosePhoto(event.currentTarget.files?.[0]);
    event.currentTarget.value = "";
  }
  async function openCamera() {
    clearMessageTimer("photo-error");
    setPhotoError("");
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "user" }, audio: false });
      streamRef.current = stream; setCameraOpen(true);
      requestAnimationFrame(() => { if (videoRef.current) { videoRef.current.srcObject = stream; videoRef.current.play().catch(() => {}); } });
    } catch { showPhotoError("Camera access is unavailable or was denied. Check browser camera permission."); }
  }
  function closeCamera() { streamRef.current?.getTracks().forEach(track => track.stop()); streamRef.current = null; setCameraOpen(false); }
  function capturePhoto() {
    const video = videoRef.current; const canvas = canvasRef.current;
    if (!video?.videoWidth || !canvas) { showPhotoError("The camera is not ready yet."); return; }
    canvas.width = video.videoWidth; canvas.height = video.videoHeight;
    canvas.getContext("2d").drawImage(video, 0, 0);
    canvas.toBlob(blob => { if (blob) { const file = new File([blob], "admin-profile.webp", { type: "image/webp" }); choosePhoto(file); closeCamera(); } }, "image/webp", .9);
  }
  async function savePhoto() {
    const file = pendingPhoto;
    if (!previewUrl || !file) { setPhotoError("Select or capture a photo to preview before saving."); return; }
    setPhotoBusy(true); setPhotoError(""); clearMessageTimer("photo-error");
    try {
      const body = new FormData(); body.append("photo", file, file.name || "admin-profile.jpg");
      await adminApi.request("/users/me/photo", { method: "PUT", body });
      const blob = await adminApi.request("/users/me/photo", { responseType: "blob" });
      const next = URL.createObjectURL(blob); onProfilePhotoChange?.(next); setPreviewUrl(null); setPendingPhoto(null); if (fileRef.current) fileRef.current.value = ""; showNotice("Profile photo saved.");
    } catch (error) { const message = error.message || "Profile photo could not be saved."; showPhotoError(message); notify?.("error", message); }
    finally { setPhotoBusy(false); }
  }
  async function removePhoto() {
    setRemoveConfirmOpen(false);
    setPhotoBusy(true);
    try { await adminApi.request("/users/me/photo", { method: "DELETE" }); onProfilePhotoChange?.(null); setPreviewUrl(null); setPendingPhoto(null); if (fileRef.current) fileRef.current.value = ""; showNotice("Profile photo removed."); }
    catch (error) { const message = error.message || "Profile photo could not be removed."; showPhotoError(message); notify?.("error", message); }
    finally { setPhotoBusy(false); }
  }
  async function downloadCard() { try { await downloadEmployeeCard({ employee: { name: account.name, id: account.employeeId || account.loginId, department: account.department, designation: account.designation || (account.role === "super_admin" ? "Super Admin" : "Admin"), joinedDate: account.joinedDate }, photoUrl: profilePhotoUrl, requireJoiningDate: false }); notify?.("success", "ID card downloaded."); } catch (error) { const message = error.message || "The ID card could not be generated."; showNotice(message); notify?.("error", message); } }
  async function changePassword(event) {
    event.preventDefault();
    clearMessageTimer("password-message"); setPasswordMessage("");
    const errors = validateAdminPassword(passwordForm);
    setPasswordTouched({ currentPassword: true, newPassword: true, confirmPassword: true });
    setPasswordErrors(errors);
    if (Object.keys(errors).length) return;
    try {
      await adminApi.request("/users/me/password", { method: "PUT", body: { currentPassword: passwordForm.currentPassword, newPassword: passwordForm.newPassword } });
      setPasswordForm({ currentPassword: "", newPassword: "", confirmPassword: "" }); setPasswordErrors({}); setPasswordTouched({}); setPasswordVisibility({ currentPassword: false, newPassword: false, confirmPassword: false }); showPasswordMessage("Password changed successfully.", "success"); notify?.("success", "Password changed successfully.");
    } catch (error) { const message = error.message || "Password could not be changed."; showPasswordMessage(message); notify?.("error", message); }
  }
  const set = key => event => {
    setSaved(false); clearMessageTimer("saved"); setProfileError("");
    const next = { ...form, [key]: event.target.value };
    setForm(next);
    const validation = validateAdminProfile(next);
    setProfileErrors(current => ({ ...current, [key]: validation.errors[key] || "" }));
  };
  async function submit(event) {
    event.preventDefault();
    const validation = validateAdminProfile(form);
    setProfileErrors(validation.errors);
    if (Object.keys(validation.errors).length) return;
    let failureMessage = "";
    const savedAccount = await updateAccount(account.id, validation.values, { onError: error => { failureMessage = error.message || "Profile details could not be saved."; } });
    if (!savedAccount) { temporaryMessage(setProfileError, "profile-error", failureMessage || "Profile details could not be saved. Review any error above and try again.", 5000); return; }
    setForm(validation.values);
    scheduleAutoDismiss(setSaved, timersRef.current, "saved", true, false, ADMIN_PROFILE_MESSAGE_TIMEOUT_MS);
    showNotice("Profile details saved.");
  }
  function changePasswordField(key, value) {
    const next = { ...passwordForm, [key]: value };
    setPasswordForm(next);
    setPasswordTouched(current => ({ ...current, [key]: true }));
    const errors = validateAdminPassword(next);
    setPasswordErrors(Object.fromEntries(Object.entries(errors).filter(([field]) => passwordTouched[field] || field === key)));
    clearMessageTimer("password-message");
    setPasswordMessage("");
  }
  const displayedPhotoUrl = getDisplayedProfilePhotoUrl(previewUrl, profilePhotoUrl);
  return <div className="admin-profile-page">
  <PageHeader title="My profile" description="Update the personal details shown in your admin workspace." />
  <div className="admin-profile-layout">
    <section className="admin-card">
      <div className="admin-card-header">
        <div>
          <h2>Personal information</h2>
          <p>Profile changes are saved to your account.</p>
        </div>
      </div>
      <div className="admin-card-body">
        <div className="admin-profile-photo-tools">{displayedPhotoUrl ? <img className={`admin-profile-photo-preview${previewUrl ? " is-selected" : ""}`} src={displayedPhotoUrl} alt={previewUrl ? "Selected profile photo preview" : "Current profile photo"} /> : <span className="admin-profile-avatar">{account.name.split(" ").map(part => part[0]).slice(0, 2).join("")}</span>}<input ref={fileRef} type="file" accept="image/jpeg,image/png,image/webp" onChange={handlePhotoSelection} hidden /><button type="button" className="admin-button admin-button--secondary" disabled={photoBusy} onClick={() => fileRef.current?.click()}>Upload Photo</button><button type="button" className="admin-button admin-button--secondary" disabled={photoBusy} onClick={cameraOpen ? closeCamera : openCamera}>{cameraOpen ? "Close Camera" : "Capture Live Photo"}</button>{previewUrl && <><button type="button" className="admin-button admin-button--primary" disabled={photoBusy} onClick={savePhoto}>{photoBusy ? "Uploading…" : "Confirm & Upload"}</button><button type="button" className="admin-button admin-button--secondary" disabled={photoBusy} onClick={() => { setPreviewUrl(null); setPendingPhoto(null); if (fileRef.current) fileRef.current.value = ""; }}>Cancel</button></>}{profilePhotoUrl && !previewUrl && <button type="button" className="admin-button admin-button--secondary" disabled={photoBusy} onClick={() => setRemoveConfirmOpen(true)}>Remove Photo</button>}<button type="button" className="admin-button admin-button--primary admin-profile-id-card-download" onClick={downloadCard}><svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M6 3h9l4 4v14H6z"/><path d="M14 3v5h5M9 13h7M9 16h5"/></svg>Download ID Card</button></div>
        {previewUrl && <p className="admin-profile-photo-preview-status" role="status">Selected photo preview. Confirm &amp; Upload to save it.</p>}
        {photoError && <p className="admin-form-error" role="alert">{photoError}</p>}{cameraOpen && <div className="admin-profile-camera"><video ref={videoRef} autoPlay playsInline muted /><button type="button" className="admin-button admin-button--primary" onClick={capturePhoto}>Capture Photo</button><canvas ref={canvasRef} hidden /></div>}
        <form className="admin-form" noValidate onSubmit={submit}>
          <div className="admin-form-grid">
            <label className="admin-field">Full name<input className={profileErrors.name ? "is-invalid" : ""} aria-invalid={Boolean(profileErrors.name)} aria-describedby={profileErrors.name ? "profile-name-error" : undefined} maxLength={120} value={form.name} onChange={set("name")} autoComplete="name" />{profileErrors.name && <span className="admin-profile-field-error" id="profile-name-error" role="alert">{profileErrors.name}</span>}</label>
            <label className="admin-field">Email address<input className={profileErrors.email ? "is-invalid" : ""} aria-invalid={Boolean(profileErrors.email)} aria-describedby={profileErrors.email ? "profile-email-error" : undefined} maxLength={254} type="email" value={form.email} onChange={set("email")} autoComplete="email" />{profileErrors.email && <span className="admin-profile-field-error" id="profile-email-error" role="alert">{profileErrors.email}</span>}</label>
            <label className="admin-field">Department<input className={profileErrors.department ? "is-invalid" : ""} aria-invalid={Boolean(profileErrors.department)} aria-describedby={profileErrors.department ? "profile-department-error" : undefined} maxLength={100} value={form.department} onChange={set("department")} />{profileErrors.department && <span className="admin-profile-field-error" id="profile-department-error" role="alert">{profileErrors.department}</span>}</label>
            <label className="admin-field">Job title<input className={profileErrors.designation ? "is-invalid" : ""} aria-invalid={Boolean(profileErrors.designation)} aria-describedby={profileErrors.designation ? "profile-designation-error" : undefined} maxLength={120} value={form.designation} onChange={set("designation")} />{profileErrors.designation && <span className="admin-profile-field-error" id="profile-designation-error" role="alert">{profileErrors.designation}</span>}</label>
          </div>{profileError && <p className="admin-profile-validation-error" role="alert">{profileError}</p>}{saved && <p className="admin-form-success admin-profile-status" role="status">Profile saved.</p>}<div className="admin-form-actions">
            <button className="admin-button admin-button--primary">Save profile</button>
          </div>
        </form>
      </div>
    </section>
    <aside className="admin-card admin-profile-summary">
      {displayedPhotoUrl ? <img className={`admin-profile-avatar-photo${previewUrl ? " is-preview" : ""}`} src={displayedPhotoUrl} alt={previewUrl ? "Selected profile photo preview" : "Admin profile"} /> : <span className="admin-profile-avatar">{account.name.split(" ").map(part => part[0]).slice(0, 2).join("")}</span>}
      <h2>{account.name}</h2>
      <p>{account.designation}</p>
      <span className={`admin-role-chip admin-role-chip--${account.role}`}>{account.role.replaceAll("_", " ")}</span>
      <dl>
        <div>
          <dt>Account status</dt>
          <dd><span className={`admin-profile-status-chip admin-profile-status-chip--${account.status || "active"}`}>{account.status || "active"}</span></dd>
        </div>
        <div>
          <dt>Department</dt>
          <dd>{account.department || "Not assigned"}</dd>
        </div>
        <div>
          <dt>Designation</dt>
          <dd>{account.designation || (account.role === "super_admin" ? "System Administrator" : "Administrator")}</dd>
        </div>
        {account.joinedDate && <div><dt>Joining date</dt><dd>{account.joinedDate}</dd></div>}
        <div>
          <dt>Login ID</dt>
          <dd>{account.loginId}</dd>
        </div>
      </dl>
    </aside>
  </div>
  {account.role === "super_admin" && <section className="admin-card admin-section-gap admin-profile-password"><div className="admin-card-header"><div><h2>Change password</h2><p>Confirm your current password and choose a new secure password.</p></div></div><div className="admin-card-body"><form className="admin-form" noValidate onSubmit={changePassword}>
    {[["currentPassword", "Current password", "current-password"], ["newPassword", "New password", "new-password"], ["confirmPassword", "Confirm new password", "new-password"]].map(([key, label, autoComplete]) => <div className="admin-field" key={key}><label htmlFor={`admin-profile-${key}`}>{label}</label><div className="admin-profile-password-input"><input id={`admin-profile-${key}`} type={passwordVisibility[key] ? "text" : "password"} autoComplete={autoComplete} maxLength={128} minLength={key === "currentPassword" ? undefined : 12} value={passwordForm[key]} aria-invalid={Boolean(passwordErrors[key])} aria-describedby={passwordErrors[key] ? `admin-profile-${key}-error` : key === "newPassword" ? "admin-profile-password-rules" : undefined} onChange={event => changePasswordField(key, event.target.value)} /><button type="button" className="admin-profile-password-toggle" aria-label={`${passwordVisibility[key] ? "Hide" : "Show"} ${label.toLowerCase()}`} aria-pressed={passwordVisibility[key]} onClick={() => setPasswordVisibility(current => togglePasswordVisibility(current, key))}><svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">{passwordVisibility[key] ? <><path d="M3 3l18 18" /><path d="M10.6 10.6a2 2 0 002.8 2.8" /><path d="M9.9 5.2A10.8 10.8 0 0112 5c5 0 8.5 4.4 9.5 7-.4 1.1-1.2 2.4-2.4 3.5" /><path d="M6.2 6.2C3.9 7.6 2.8 9.5 2.5 12c1 2.6 4.5 7 9.5 7 1 0 2-.2 2.9-.5" /></> : <><path d="M2.5 12S6 5 12 5s9.5 7 9.5 7-3.5 7-9.5 7-9.5-7-9.5-7z" /><circle cx="12" cy="12" r="3" /></>}</svg></button></div>{key === "newPassword" && <small className="admin-profile-password-rules" id="admin-profile-password-rules">12–128 characters, with at least one letter and one number.</small>}{passwordErrors[key] && <span className="admin-profile-field-error" id={`admin-profile-${key}-error`} role="alert">{passwordErrors[key]}</span>}</div>)}
    {passwordMessage && <p className={`admin-profile-password-message ${passwordMessageType === "success" ? "is-success" : "is-error"}`} role={passwordMessageType === "success" ? "status" : "alert"}>{passwordMessage}</p>}<button className="admin-button admin-button--primary" type="submit">Change password</button>
  </form></div></section>}
  {removeConfirmOpen && <ConfirmDialog title="Remove profile photo?" message="Your profile will return to its default initials image." onCancel={() => setRemoveConfirmOpen(false)} onConfirm={removePhoto} confirmLabel={photoBusy ? "Removing…" : "Confirm removal"} danger />}
  </div>;
}

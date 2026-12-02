import { useEffect, useRef, useState } from "react";
import PageHeader from "../components/common/PageHeader/PageHeader.jsx";
import "../components/employees/EmployeeDetails/EmployeeDetails.css";
import { adminApi } from "../services/api.js";
import { downloadEmployeeCard } from "../components/profile/employeeIdCard.js";
export default function AdminProfilePage({
  account,
  profilePhotoUrl,
  onProfilePhotoChange,
  updateAccount,
  setNotice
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
  const [passwordForm, setPasswordForm] = useState({ currentPassword: "", newPassword: "" });
  const [passwordMessage, setPasswordMessage] = useState("");
  const fileRef = useRef(null);
  const videoRef = useRef(null);
  const streamRef = useRef(null);
  const canvasRef = useRef(null);
  useEffect(() => () => { streamRef.current?.getTracks().forEach(track => track.stop()); if (previewUrl) URL.revokeObjectURL(previewUrl); }, [previewUrl]);
  function choosePhoto(file) {
    if (!file) return;
    setPhotoError("");
    if (!new Set(["image/jpeg", "image/png", "image/webp"]).has(file.type)) { setPhotoError("Choose a JPEG, PNG, or WebP image."); return; }
    if (file.size > 4 * 1024 * 1024) { setPhotoError("Choose an image smaller than 4 MB."); return; }
    setPendingPhoto(file); setPreviewUrl(URL.createObjectURL(file));
  }
  async function openCamera() {
    setPhotoError("");
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "user" }, audio: false });
      streamRef.current = stream; setCameraOpen(true);
      requestAnimationFrame(() => { if (videoRef.current) { videoRef.current.srcObject = stream; videoRef.current.play().catch(() => {}); } });
    } catch { setPhotoError("Camera access is unavailable or was denied. Check browser camera permission."); }
  }
  function closeCamera() { streamRef.current?.getTracks().forEach(track => track.stop()); streamRef.current = null; setCameraOpen(false); }
  function capturePhoto() {
    const video = videoRef.current; const canvas = canvasRef.current;
    if (!video?.videoWidth || !canvas) { setPhotoError("The camera is not ready yet."); return; }
    canvas.width = video.videoWidth; canvas.height = video.videoHeight;
    canvas.getContext("2d").drawImage(video, 0, 0);
    canvas.toBlob(blob => { if (blob) { const file = new File([blob], "admin-profile.webp", { type: "image/webp" }); choosePhoto(file); closeCamera(); } }, "image/webp", .9);
  }
  async function savePhoto() {
    const file = pendingPhoto;
    if (!previewUrl || !file) { setPhotoError("Select or capture a photo to preview before saving."); return; }
    setPhotoBusy(true); setPhotoError("");
    try {
      const body = new FormData(); body.append("photo", file, file.name || "admin-profile.jpg");
      await adminApi.request("/users/me/photo", { method: "PUT", body });
      const blob = await adminApi.request("/users/me/photo", { responseType: "blob" });
      const next = URL.createObjectURL(blob); onProfilePhotoChange?.(next); setPreviewUrl(null); setPendingPhoto(null); if (fileRef.current) fileRef.current.value = ""; setNotice("Profile photo saved.");
    } catch (error) { setPhotoError(error.message || "Profile photo could not be saved."); }
    finally { setPhotoBusy(false); }
  }
  async function removePhoto() {
    if (!window.confirm("Remove your profile photo?")) return;
    setPhotoBusy(true);
    try { await adminApi.request("/users/me/photo", { method: "DELETE" }); onProfilePhotoChange?.(null); setPreviewUrl(null); setPendingPhoto(null); if (fileRef.current) fileRef.current.value = ""; setNotice("Profile photo removed."); }
    catch (error) { setPhotoError(error.message || "Profile photo could not be removed."); }
    finally { setPhotoBusy(false); }
  }
  async function downloadCard() { try { await downloadEmployeeCard({ employee: { name: account.name, id: account.employeeId || account.loginId, department: account.department, designation: account.designation || (account.role === "super_admin" ? "Super Admin" : "Admin"), joinedDate: account.joinedDate }, photoUrl: profilePhotoUrl, requireJoiningDate: false }); } catch (error) { setNotice(error.message || "The ID card could not be generated."); } }
  async function changePassword(event) { event.preventDefault(); setPasswordMessage(""); try { await adminApi.request("/users/me/password", { method: "PUT", body: passwordForm }); setPasswordForm({ currentPassword: "", newPassword: "" }); setPasswordMessage("Password changed successfully."); } catch (error) { setPasswordMessage(error.message || "Password could not be changed."); } }
  const set = key => event => {
    setSaved(false);
    setForm(value => ({
      ...value,
      [key]: event.target.value
    }));
  };
  async function submit(event) {
    event.preventDefault();
    const saved = await updateAccount(account.id, form);
    if (!saved) return;
    setSaved(true);
    setNotice("Profile details saved.");
  }
  return <>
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
        <div className="admin-profile-photo-tools">{(previewUrl || profilePhotoUrl) ? <img src={previewUrl || profilePhotoUrl} alt="Profile photo preview" /> : <span className="admin-profile-avatar">{account.name.split(" ").map(part => part[0]).slice(0, 2).join("")}</span>}<input ref={fileRef} type="file" accept="image/jpeg,image/png,image/webp" onChange={event => choosePhoto(event.target.files?.[0])} hidden /><button type="button" className="admin-button admin-button--secondary" disabled={photoBusy} onClick={() => fileRef.current?.click()}>Upload Photo</button><button type="button" className="admin-button admin-button--secondary" disabled={photoBusy} onClick={cameraOpen ? closeCamera : openCamera}>{cameraOpen ? "Close Camera" : "Capture Live Photo"}</button>{previewUrl && <><button type="button" className="admin-button admin-button--primary" disabled={photoBusy} onClick={savePhoto}>{photoBusy ? "Saving…" : "Save Photo"}</button><button type="button" className="admin-button admin-button--secondary" disabled={photoBusy} onClick={() => { setPreviewUrl(null); setPendingPhoto(null); if (fileRef.current) fileRef.current.value = ""; }}>Cancel preview</button></>}{profilePhotoUrl && !previewUrl && <button type="button" className="admin-button admin-button--secondary" disabled={photoBusy} onClick={removePhoto}>Remove Photo</button>}<button type="button" className="admin-button admin-button--secondary" onClick={downloadCard}>Download ID Card</button></div>
        {photoError && <p className="admin-form-error" role="alert">{photoError}</p>}{cameraOpen && <div className="admin-profile-camera"><video ref={videoRef} autoPlay playsInline muted /><button type="button" className="admin-button admin-button--primary" onClick={capturePhoto}>Capture Photo</button><canvas ref={canvasRef} hidden /></div>}
        <form className="admin-form" onSubmit={submit}>
          <div className="admin-form-grid">
            <label className="admin-field">Full name<input value={form.name} onChange={set("name")} required />
            </label>
            <label className="admin-field">Email address<input type="email" value={form.email} onChange={set("email")} required />
            </label>
            <label className="admin-field">Department<input value={form.department} onChange={set("department")} />
            </label>
            <label className="admin-field">Job title<input value={form.designation} onChange={set("designation")} />
            </label>
          </div>{saved && <p className="admin-form-success" role="status">Profile saved.</p>}<div className="admin-form-actions">
            <button className="admin-button admin-button--primary">Save profile</button>
          </div>
        </form>
      </div>
    </section>
    <aside className="admin-card admin-profile-summary">
      {profilePhotoUrl ? <img className="admin-profile-avatar-photo" src={profilePhotoUrl} alt="Admin profile" /> : <span className="admin-profile-avatar">{account.name.split(" ").map(part => part[0]).slice(0, 2).join("")}</span>}
      <h2>{account.name}</h2>
      <p>{account.designation}</p>
      <span className="admin-role-chip">{account.role.replaceAll("_", " ")}</span>
      <dl>
        <div>
          <dt>Login ID</dt>
          <dd>{account.loginId}</dd>
        </div>
        <div>
          <dt>Admin ID</dt>
          <dd>{account.employeeId || account.loginId}</dd>
        </div>
      </dl>
    </aside>
  </div>
  {account.role === "super_admin" && <section className="admin-card admin-section-gap"><div className="admin-card-header"><div><h2>Change password</h2><p>Confirm your current password and choose a new secure password.</p></div></div><div className="admin-card-body"><form className="admin-form" onSubmit={changePassword}><label className="admin-field">Current password<input type="password" autoComplete="current-password" value={passwordForm.currentPassword} onChange={event => setPasswordForm(value => ({ ...value, currentPassword: event.target.value }))} required /></label><label className="admin-field">New password<input type="password" autoComplete="new-password" minLength="12" value={passwordForm.newPassword} onChange={event => setPasswordForm(value => ({ ...value, newPassword: event.target.value }))} required /></label>{passwordMessage && <p role="status">{passwordMessage}</p>}<button className="admin-button admin-button--primary">Change password</button></form></div></section>}
</>;
}

import PageHeader from "../components/common/PageHeader/PageHeader.jsx";
import "../components/access/PermissionGuard/PermissionGuard.css";
export default function AccessDeniedPage({
  account
}) {
  return <section className="admin-denied">
  <span>403</span>
  <PageHeader eyebrow="ACCESS CONTROL" title="This area is unavailable" description={account?.role === "staff" ? "Staff accounts cannot access the Admin Portal." : "Your Admin account does not have permission to view this page."} />
  <a className="admin-button admin-button--primary" href="/login" data-admin-link>Sign in with an authorized account</a>
</section>;
}

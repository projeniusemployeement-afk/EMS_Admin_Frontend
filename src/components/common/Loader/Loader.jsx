import "./Loader.css";
export default function Loader({
  label = "Loading portal"
}) {
  return <div className="admin-loader" role="status">
  <span className="admin-loader-spinner" />{label}</div>;
}

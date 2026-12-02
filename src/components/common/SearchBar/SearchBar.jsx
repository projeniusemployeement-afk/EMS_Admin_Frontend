import "./SearchBar.css";

export default function SearchBar({ value, onChange, placeholder = "Search...", className = "" }) {
  return <label className={`admin-search ${className}`}>
    <span className="admin-search-icon" aria-hidden="true" />
    <input type="search" value={value} onChange={(event) => onChange(event.target.value)} placeholder={placeholder} />
  </label>;
}

import "./Pagination.css";

export default function Pagination({ page, pages, onPageChange, disabled = false, className = "" }) {
  const safePages = Math.max(1, Number(pages) || 1);
  const safePage = Math.min(safePages, Math.max(1, Number(page) || 1));
  return <nav className={`admin-pagination ${className}`.trim()} aria-label="Pagination">
    <span>Page {safePage} of {safePages}</span>
    <button className="admin-button admin-button--secondary" type="button" disabled={disabled || safePage <= 1} onClick={() => onPageChange(Math.max(1, safePage - 1))}>Previous</button>
    {Array.from({ length: safePages }, (_, index) => index + 1).map(number => <button key={number} className={`admin-button ${number === safePage ? "admin-button--primary" : "admin-button--secondary"}`} aria-current={number === safePage ? "page" : undefined} type="button" disabled={disabled} onClick={() => onPageChange(number)}>{number}</button>)}
    <button className="admin-button admin-button--secondary" type="button" disabled={disabled || safePage >= safePages} onClick={() => onPageChange(Math.min(safePages, safePage + 1))}>Next</button>
  </nav>;
}

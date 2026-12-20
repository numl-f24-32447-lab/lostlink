export default function Pagination({ meta, onPage }) {
  if (!meta) return null;
  const pages = Math.max(Math.ceil(meta.total / meta.limit), 1);
  return (
    <div style={{ display: 'flex', gap: 8, alignItems: 'center', margin: '12px 0' }}>
      <button className="btn secondary" disabled={meta.page <= 1} onClick={() => onPage(meta.page - 1)}>Prev</button>
      <span>Page {meta.page} of {pages} ({meta.total} results)</span>
      <button className="btn secondary" disabled={meta.page >= pages} onClick={() => onPage(meta.page + 1)}>Next</button>
    </div>
  );
}
import { useEffect, useState } from 'react';
import api, { errMsg } from '../api/client';
import Pagination from '../components/Pagination';

export default function Flags() {
  const [rows, setRows] = useState([]);
  const [meta, setMeta] = useState(null);
  const [err, setErr] = useState('');

  async function load(page = 1) {
    try {
      const r = await api.get('/flags', { params: { status: 'open', page, limit: 10 } });
      setRows(r.data.data); setMeta(r.data.meta);
    } catch (e) { setErr(errMsg(e)); }
  }
  useEffect(() => { load(1); }, []);

  async function decide(id, decision) {
    setErr('');
    try { await api.patch(`/flags/${id}`, { decision }); load(1); } catch (e) { setErr(errMsg(e)); }
  }
  return (
    <div className="container">
      <h2>Reports awaiting moderation</h2>
      {err && <p className="error">{err}</p>}
      <table><thead><tr><th>Type</th><th>Item</th><th>Reason</th><th>Reported by</th><th></th></tr></thead><tbody>
        {rows.map((f) => (
          <tr key={f.id}><td>{f.target_type}</td><td>#{f.target_id}</td><td>{f.reason}</td><td>{f.flagged_by_name}</td>
            <td>
              <button className="btn small" onClick={() => decide(f.id, 'upheld')}>Uphold</button>
              <button className="btn small secondary" onClick={() => decide(f.id, 'dismissed')}>Dismiss</button>
            </td></tr>
        ))}
      </tbody></table>
      {rows.length === 0 && <p>Nothing to moderate.</p>}
      <Pagination meta={meta} onPage={load} />
    </div>
  );
}
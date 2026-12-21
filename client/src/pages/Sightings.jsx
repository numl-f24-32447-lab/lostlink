import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import api, { errMsg } from '../api/client';
import Pagination from '../components/Pagination';

export default function Sightings() {
  const [rows, setRows] = useState([]);
  const [meta, setMeta] = useState(null);
  const [status, setStatus] = useState('');
  const [error, setError] = useState('');

  async function load(page = 1) {
    const params = { page, limit: 10 };
    if (status) params.status = status;
    try {
      const r = await api.get('/sightings', { params });
      setRows(r.data.data); setMeta(r.data.meta);
    } catch (e) { setError(errMsg(e)); }
  }
  useEffect(() => { load(1); /* eslint-disable-next-line */ }, []);

  return (
    <div className="container">
      <h2>Sightings</h2>
      <div className="card" style={{ display: 'flex', gap: 8, alignItems: 'end' }}>
        <div>
          <label>Status</label>
          <select className="input" value={status} onChange={(e) => setStatus(e.target.value)}>
            <option value="">All</option>
            {['new', 'under_review', 'needs_info', 'credible', 'rejected', 'escalated'].map((s) => <option key={s}>{s}</option>)}
          </select>
        </div>
        <button className="btn" onClick={() => load(1)}>Apply</button>
      </div>
      {error && <p className="error">{error}</p>}
      <table>
        <thead><tr><th>#</th><th>Case</th><th>Seen at</th><th>Location</th><th>Status</th><th></th></tr></thead>
        <tbody>
          {rows.map((s) => (
            <tr key={s.id}>
              <td>{s.id}</td><td>{s.reference_no}</td>
              <td>{new Date(s.seen_at).toLocaleString()}</td>
              <td>{s.area ? s.area + ', ' : ''}{s.city}</td>
              <td><span className="status">{s.status}</span></td>
              <td><Link to={`/sightings/${s.id}`}>Open</Link></td>
            </tr>
          ))}
        </tbody>
      </table>
      {rows.length === 0 && <p>No sightings found.</p>}
      <Pagination meta={meta} onPage={load} />
    </div>
  );
}
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import api, { errMsg } from '../api/client';
import { useAuth } from '../context/AuthContext';
import Pagination from '../components/Pagination';

export default function MyCases() {
  const { user } = useAuth();
  const isStaff = ['case_officer', 'admin'].includes(user.role);
  const [rows, setRows] = useState([]);
  const [meta, setMeta] = useState(null);
  const [f, setF] = useState({ search: '', status: '', sort: 'newest' });
  const [error, setError] = useState('');

  async function load(page = 1) {
    const params = { page, limit: 8, sort: f.sort };
    if (f.search) params.search = f.search;
    if (f.status) params.status = f.status;
    try {
      const r = await api.get('/cases', { params });
      setRows(r.data.data); setMeta(r.data.meta);
    } catch (e) { setError(errMsg(e)); }
  }
  useEffect(() => { load(1); /* eslint-disable-next-line */ }, []);

  return (
    <div className="container">
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <h2>{isStaff ? 'All cases' : 'My cases'}</h2>
        {['family_reporter', 'org_partner'].includes(user.role) && <Link to="/cases/new" className="btn" style={{ textDecoration: 'none' }}>+ New case</Link>}
      </div>
      <form className="card" onSubmit={(e) => { e.preventDefault(); load(1); }}>
        <div className="grid">
          <div><label>Search name or reference</label><input className="input" value={f.search} onChange={(e) => setF({ ...f, search: e.target.value })} /></div>
          <div>
            <label>Status</label>
            <select className="input" value={f.status} onChange={(e) => setF({ ...f, status: e.target.value })}>
              <option value="">All</option>
              {['draft', 'pending_verification', 'rejected', 'verified', 'active', 'located', 'reunification_pending', 'closed'].map((s) => <option key={s} value={s}>{s}</option>)}
            </select>
          </div>
          <div>
            <label>Sort</label>
            <select className="input" value={f.sort} onChange={(e) => setF({ ...f, sort: e.target.value })}>
              <option value="newest">Newest</option><option value="oldest">Oldest</option>
              <option value="name">Name</option><option value="age">Age</option>
            </select>
          </div>
        </div>
        <button className="btn">Apply</button>
      </form>
      {error && <p className="error">{error}</p>}
      <table>
        <thead><tr><th>Reference</th><th>Name</th><th>City</th><th>Status</th><th></th></tr></thead>
        <tbody>
          {rows.map((c) => (
            <tr key={c.id}>
              <td>{c.reference_no}</td><td>{c.full_name}</td><td>{c.last_seen_city}</td>
              <td><span className="status">{c.status}</span></td>
              <td><Link to={`/cases/${c.id}`}>Open</Link></td>
            </tr>
          ))}
        </tbody>
      </table>
      {rows.length === 0 && <p>No cases found.</p>}
      <Pagination meta={meta} onPage={load} />
    </div>
  );
}
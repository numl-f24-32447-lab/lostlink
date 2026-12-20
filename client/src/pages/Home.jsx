import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import api, { errMsg } from '../api/client';
import Pagination from '../components/Pagination';

const API_ROOT = (import.meta.env.VITE_API_URL || 'http://localhost:5000/api').replace('/api', '');

export default function Home() {
  const [filters, setFilters] = useState({ name: '', city: '', age_min: '', age_max: '', gender: '', sort: 'newest' });
  const [rows, setRows] = useState([]);
  const [meta, setMeta] = useState(null);
  const [error, setError] = useState('');

  async function load(page = 1) {
    setError('');
    const params = { page, limit: 6 };
    Object.entries(filters).forEach(([k, v]) => { if (v) params[k] = v; });
    try {
      const r = await api.get('/public/cases', { params });
      setRows(r.data.data);
      setMeta(r.data.meta);
    } catch (e) { setError(errMsg(e)); }
  }

  useEffect(() => { load(1); /* eslint-disable-next-line */ }, []);
  const set = (k) => (e) => setFilters({ ...filters, [k]: e.target.value });

  return (
    <div className="container">
      <h1>Find a missing person</h1>
      <form className="card" onSubmit={(e) => { e.preventDefault(); load(1); }}>
        <div className="grid">
          <div><label>Name</label><input className="input" value={filters.name} onChange={set('name')} /></div>
          <div><label>City</label><input className="input" value={filters.city} onChange={set('city')} /></div>
          <div><label>Age from</label><input className="input" type="number" min="0" value={filters.age_min} onChange={set('age_min')} /></div>
          <div><label>Age to</label><input className="input" type="number" min="0" value={filters.age_max} onChange={set('age_max')} /></div>
          <div>
            <label>Gender</label>
            <select className="input" value={filters.gender} onChange={set('gender')}>
              <option value="">Any</option><option value="male">Male</option>
              <option value="female">Female</option><option value="other">Other</option>
            </select>
          </div>
          <div>
            <label>Sort by</label>
            <select className="input" value={filters.sort} onChange={set('sort')}>
              <option value="newest">Newest</option><option value="oldest">Oldest</option>
              <option value="last_seen">Last seen</option><option value="age">Age</option>
            </select>
          </div>
        </div>
        <button className="btn">Search</button>
      </form>

      {error && <p className="error">{error}</p>}
      {!error && rows.length === 0 && <p>No cases match your search.</p>}
      <div className="grid">
        {rows.map((c) => (
          <Link key={c.reference_no} to={`/case/${c.reference_no}`} style={{ textDecoration: 'none', color: 'inherit' }}>
            <div className="card">
              {c.photo_url
                ? <img src={API_ROOT + c.photo_url} alt="" style={{ width: '100%', height: 140, objectFit: 'cover', borderRadius: 6 }} />
                : <div style={{ height: 140, background: '#e5e7eb', borderRadius: 6 }} />}
              <h3 style={{ margin: '8px 0 4px' }}>{c.name}</h3>
              <div>{c.last_seen_city} · age {c.age_range || 'unknown'}</div>
              <span className="status">{c.reference_no}</span>
            </div>
          </Link>
        ))}
      </div>
      <Pagination meta={meta} onPage={load} />
    </div>
  );
}
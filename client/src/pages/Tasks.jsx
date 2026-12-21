import { useEffect, useState } from 'react';
import api, { errMsg } from '../api/client';
import { useAuth } from '../context/AuthContext';
import Pagination from '../components/Pagination';

export default function Tasks() {
  const { user } = useAuth();
  const isOrg = user.role === 'org_partner';
  const [rows, setRows] = useState([]);
  const [meta, setMeta] = useState(null);
  const [volunteers, setVolunteers] = useState([]);
  const [form, setForm] = useState({ case_id: '', assigned_to: '', title: '', area: '' });
  const [err, setErr] = useState('');

  async function load(page = 1) {
    try {
      const r = await api.get('/tasks', { params: { page, limit: 10 } });
      setRows(r.data.data); setMeta(r.data.meta);
    } catch (e) { setErr(errMsg(e)); }
  }
  useEffect(() => {
    load(1);
    if (isOrg) api.get('/organizations/mine').then((r) => setVolunteers((r.data.data?.members || []).filter((m) => m.role === 'volunteer'))).catch(() => {});
    // eslint-disable-next-line
  }, []);

  async function create(e) {
    e.preventDefault(); setErr('');
    try {
      await api.post('/tasks', { case_id: Number(form.case_id), assigned_to: Number(form.assigned_to), title: form.title, area: form.area });
      setForm({ case_id: '', assigned_to: '', title: '', area: '' }); load(1);
    } catch (e2) { setErr(errMsg(e2)); }
  }
  async function setStatus(id, status) {
    setErr('');
    try { await api.patch(`/tasks/${id}/status`, { status }); load(meta?.page || 1); } catch (e) { setErr(errMsg(e)); }
  }

  return (
    <div className="container">
      <h2>{isOrg ? 'Organization tasks' : 'My tasks'}</h2>
      {err && <p className="error">{err}</p>}
      {isOrg && (
        <form className="card" onSubmit={create}>
          <h3>Assign a task</h3>
          <div className="grid">
            <div><label>Case id (active case)</label><input className="input" type="number" required value={form.case_id} onChange={(e) => setForm({ ...form, case_id: e.target.value })} /></div>
            <div><label>Volunteer</label>
              <select className="input" required value={form.assigned_to} onChange={(e) => setForm({ ...form, assigned_to: e.target.value })}>
                <option value="">Select</option>
                {volunteers.map((v) => <option key={v.id} value={v.id}>{v.name}</option>)}
              </select></div>
            <div><label>Title</label><input className="input" required minLength={3} value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} /></div>
            <div><label>Area</label><input className="input" value={form.area} onChange={(e) => setForm({ ...form, area: e.target.value })} /></div>
          </div>
          <button className="btn">Create task</button>
        </form>
      )}
      <table><thead><tr><th>Case</th><th>Task</th><th>Area</th>{isOrg && <th>Volunteer</th>}<th>Status</th><th></th></tr></thead><tbody>
        {rows.map((t) => (
          <tr key={t.id}><td>{t.reference_no}</td><td>{t.title}</td><td>{t.area}</td>
            {isOrg && <td>{t.volunteer_name}</td>}
            <td><span className="status">{t.status}</span></td>
            <td>{!isOrg && t.status === 'assigned' && <button className="btn small" onClick={() => setStatus(t.id, 'in_progress')}>Start</button>}
              {!isOrg && t.status !== 'done' && <button className="btn small" onClick={() => setStatus(t.id, 'done')}>Done</button>}</td></tr>
        ))}
      </tbody></table>
      {rows.length === 0 && <p>No tasks.</p>}
      <Pagination meta={meta} onPage={load} />
    </div>
  );
}
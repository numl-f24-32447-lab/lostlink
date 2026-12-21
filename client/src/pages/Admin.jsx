import { useEffect, useState, useCallback } from 'react';
import api, { errMsg } from '../api/client';
import Pagination from '../components/Pagination';

function useList(url, params = {}) {
  const [rows, setRows] = useState([]);
  const [meta, setMeta] = useState(null);
  const [error, setError] = useState('');
  const key = JSON.stringify(params);
  const load = useCallback(async (page = 1) => {
    try {
      const r = await api.get(url, { params: { ...params, page, limit: 10 } });
      setRows(r.data.data); setMeta(r.data.meta);
    } catch (e) { setError(errMsg(e)); }
    // eslint-disable-next-line
  }, [url, key]);
  useEffect(() => { load(1); }, [load]);
  return { rows, meta, error, load };
}

function Approvals() {
  const users = useList('/users/pending');
  const orgs = useList('/organizations', { status: 'pending' });
  const [msg, setMsg] = useState('');

  async function decide(path, decision, reload) {
    setMsg('');
    try { await api.patch(path, { decision }); reload(1); } catch (e) { setMsg(errMsg(e)); }
  }
  return (
    <>
      {msg && <p className="error">{msg}</p>}
      <h3>Officers and partners awaiting approval</h3>
      <table><thead><tr><th>Name</th><th>Email</th><th>Role</th><th></th></tr></thead><tbody>
        {users.rows.map((u) => (
          <tr key={u.id}><td>{u.name}</td><td>{u.email}</td><td>{u.role}</td>
            <td>
              <button className="btn small" onClick={() => decide(`/users/${u.id}/verification`, 'approved', users.load)}>Approve</button>
              <button className="btn small secondary" onClick={() => decide(`/users/${u.id}/verification`, 'rejected', users.load)}>Reject</button>
            </td></tr>
        ))}
      </tbody></table>
      {users.rows.length === 0 && <p>Nobody is waiting.</p>}

      <h3>Organizations awaiting verification</h3>
      <table><thead><tr><th>Name</th><th>Registration</th><th>Type</th><th></th></tr></thead><tbody>
        {orgs.rows.map((o) => (
          <tr key={o.id}><td>{o.name}</td><td>{o.registration_no}</td><td>{o.type}</td>
            <td>
              <button className="btn small" onClick={() => decide(`/organizations/${o.id}/verification`, 'approved', orgs.load)}>Approve</button>
              <button className="btn small secondary" onClick={() => decide(`/organizations/${o.id}/verification`, 'rejected', orgs.load)}>Reject</button>
            </td></tr>
        ))}
      </tbody></table>
      {orgs.rows.length === 0 && <p>No organizations are waiting.</p>}
    </>
  );
}

function Users() {
  const [f, setF] = useState({ search: '', role: '' });
  const [applied, setApplied] = useState({});
  const users = useList('/users', applied);
  const [msg, setMsg] = useState('');

  async function toggle(u) {
    setMsg('');
    try { await api.patch(`/users/${u.id}/active`, { is_active: !u.is_active }); users.load(users.meta?.page || 1); }
    catch (e) { setMsg(errMsg(e)); }
  }
  async function setOrg(u) {
    const v = window.prompt('Organization id (leave empty to remove):');
    if (v === null) return;
    try { await api.patch(`/users/${u.id}/org`, { org_id: v ? Number(v) : null }); users.load(users.meta?.page || 1); }
    catch (e) { setMsg(errMsg(e)); }
  }
  return (
    <>
      <div className="card" style={{ display: 'flex', gap: 8, alignItems: 'end', flexWrap: 'wrap' }}>
        <div><label>Search</label><input className="input" value={f.search} onChange={(e) => setF({ ...f, search: e.target.value })} /></div>
        <div><label>Role</label>
          <select className="input" value={f.role} onChange={(e) => setF({ ...f, role: e.target.value })}>
            <option value="">All</option>
            {['family_reporter', 'volunteer', 'case_officer', 'org_partner', 'admin'].map((r) => <option key={r}>{r}</option>)}
          </select></div>
        <button className="btn" onClick={() => setApplied({ ...(f.search && { search: f.search }), ...(f.role && { role: f.role }) })}>Apply</button>
      </div>
      {msg && <p className="error">{msg}</p>}
      <table><thead><tr><th>Name</th><th>Email</th><th>Role</th><th>Verified</th><th>Org</th><th>Active</th><th></th></tr></thead><tbody>
        {users.rows.map((u) => (
          <tr key={u.id}><td>{u.name}</td><td>{u.email}</td><td>{u.role}</td><td>{u.verification_status}</td>
            <td>{u.org_name || '-'}</td><td>{u.is_active ? 'Yes' : 'No'}</td>
            <td>
              <button className="btn small secondary" onClick={() => toggle(u)}>{u.is_active ? 'Deactivate' : 'Activate'}</button>
              <button className="btn small secondary" onClick={() => setOrg(u)}>Set org</button>
            </td></tr>
        ))}
      </tbody></table>
      <Pagination meta={users.meta} onPage={users.load} />
    </>
  );
}

function Logs({ url, cols }) {
  const logs = useList(url);
  return (
    <>
      <table><thead><tr>{cols.map((c) => <th key={c[0]}>{c[0]}</th>)}</tr></thead><tbody>
        {logs.rows.map((r) => (
          <tr key={r.id}>{cols.map((c) => <td key={c[0]}>{c[1](r)}</td>)}</tr>
        ))}
      </tbody></table>
      {logs.error && <p className="error">{logs.error}</p>}
      <Pagination meta={logs.meta} onPage={logs.load} />
    </>
  );
}

export default function Admin() {
  const [tab, setTab] = useState('approvals');
  const tabs = { approvals: 'Approvals', users: 'Users', audit: 'Audit log', access: 'Data access log' };
  return (
    <div className="container">
      <h2>Administration</h2>
      <div style={{ display: 'flex', gap: 8, marginBottom: 12 }}>
        {Object.entries(tabs).map(([k, v]) => (
          <button key={k} className={'btn' + (tab === k ? '' : ' secondary')} style={{ marginTop: 0 }} onClick={() => setTab(k)}>{v}</button>
        ))}
      </div>
      {tab === 'approvals' && <Approvals />}
      {tab === 'users' && <Users />}
      {tab === 'audit' && <Logs url="/audit/logs" cols={[
        ['When', (r) => new Date(r.created_at).toLocaleString()], ['User', (r) => r.user_name || '-'],
        ['Action', (r) => r.action], ['Entity', (r) => `${r.entity_type} #${r.entity_id ?? ''}`]]} />}
      {tab === 'access' && <Logs url="/audit/data-access" cols={[
        ['When', (r) => new Date(r.created_at).toLocaleString()], ['User', (r) => r.user_name || '-'],
        ['Case', (r) => r.reference_no || '-'], ['Data', (r) => r.field_group], ['Access', (r) => r.access_type]]} />}
    </div>
  );
}
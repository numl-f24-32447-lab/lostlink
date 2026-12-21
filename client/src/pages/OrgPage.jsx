import { useEffect, useState } from 'react';
import api, { errMsg } from '../api/client';

export default function OrgPage() {
  const [org, setOrg] = useState(undefined);
  const [referrals, setReferrals] = useState([]);
  const [orgs, setOrgs] = useState([]);
  const [form, setForm] = useState({ name: '', registration_no: '', type: '', contact_email: '' });
  const [ref, setRef] = useState({ case_id: '', to_org_id: '', reason: '' });
  const [err, setErr] = useState('');

  async function load() {
    try {
      const r = await api.get('/organizations/mine');
      setOrg(r.data.data);
      if (r.data.data) {
        api.get('/referrals').then((x) => setReferrals(x.data.data)).catch(() => {});
        api.get('/organizations').then((x) => setOrgs(x.data.data.filter((o) => o.id !== r.data.data.id))).catch(() => {});
      }
    } catch (e) { setErr(errMsg(e)); }
  }
  useEffect(() => { load(); }, []);

  async function createOrg(e) {
    e.preventDefault(); setErr('');
    try { await api.post('/organizations', form); load(); } catch (e2) { setErr(errMsg(e2)); }
  }
  async function sendReferral(e) {
    e.preventDefault(); setErr('');
    try {
      await api.post('/referrals', { case_id: Number(ref.case_id), to_org_id: Number(ref.to_org_id), reason: ref.reason });
      setRef({ case_id: '', to_org_id: '', reason: '' }); load();
    } catch (e2) { setErr(errMsg(e2)); }
  }
  async function answer(id, decision) {
    setErr('');
    try { await api.patch(`/referrals/${id}`, { decision }); load(); } catch (e) { setErr(errMsg(e)); }
  }

  if (org === undefined) return <div className="container">{err ? <p className="error">{err}</p> : 'Loading...'}</div>;

  if (org === null) return (
    <div className="container narrow">
      <h2>Register your organization</h2>
      <form className="card" onSubmit={createOrg}>
        {err && <p className="error">{err}</p>}
        <label>Name</label><input className="input" required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
        <label>Registration number</label><input className="input" required value={form.registration_no} onChange={(e) => setForm({ ...form, registration_no: e.target.value })} />
        <label>Type</label><input className="input" value={form.type} onChange={(e) => setForm({ ...form, type: e.target.value })} />
        <label>Contact email</label><input className="input" type="email" value={form.contact_email} onChange={(e) => setForm({ ...form, contact_email: e.target.value })} />
        <button className="btn">Submit for verification</button>
      </form>
    </div>
  );

  return (
    <div className="container">
      <h2>{org.name} <span className="status">{org.status}</span></h2>
      {err && <p className="error">{err}</p>}
      <div className="card">
        <h3>Members</h3>
        {org.members.map((m) => <div key={m.id}>{m.name} · {m.role} · {m.verification_status}</div>)}
        <small>Ask the admin to link volunteers and officers to your organization.</small>
      </div>

      {org.status === 'verified' && (
        <form className="card" onSubmit={sendReferral}>
          <h3>Refer a case to another organization</h3>
          <div className="grid">
            <div><label>Case id</label><input className="input" type="number" required value={ref.case_id} onChange={(e) => setRef({ ...ref, case_id: e.target.value })} /></div>
            <div><label>To organization</label>
              <select className="input" required value={ref.to_org_id} onChange={(e) => setRef({ ...ref, to_org_id: e.target.value })}>
                <option value="">Select</option>
                {orgs.map((o) => <option key={o.id} value={o.id}>{o.name}</option>)}
              </select></div>
            <div><label>Reason</label><input className="input" required minLength={3} value={ref.reason} onChange={(e) => setRef({ ...ref, reason: e.target.value })} /></div>
          </div>
          <button className="btn">Send referral</button>
        </form>
      )}

      <h3>Referrals</h3>
      <table><thead><tr><th>Case</th><th>From</th><th>To</th><th>Reason</th><th>Status</th><th></th></tr></thead><tbody>
        {referrals.map((r) => (
          <tr key={r.id}><td>{r.reference_no}</td><td>{r.from_org}</td><td>{r.to_org}</td><td>{r.reason}</td>
            <td><span className="status">{r.status}</span></td>
            <td>{r.status === 'pending' && r.to_org_id === org.id && (<>
              <button className="btn small" onClick={() => answer(r.id, 'accepted')}>Accept</button>
              <button className="btn small secondary" onClick={() => answer(r.id, 'declined')}>Decline</button>
            </>)}</td></tr>
        ))}
      </tbody></table>
      {referrals.length === 0 && <p>No referrals.</p>}
    </div>
  );
}
import { useEffect, useState, useCallback } from 'react';
import { useParams } from 'react-router-dom';
import api, { errMsg } from '../api/client';
import { useAuth } from '../context/AuthContext';

const API_ROOT = (import.meta.env.VITE_API_URL || '/api').replace(/\/api\/?$/, '');

export default function CaseDetail() {
  const { id } = useParams();
  const { user } = useAuth();
  const isStaff = ['case_officer', 'admin'].includes(user.role);
  const [c, setC] = useState(null);
  const [timeline, setTimeline] = useState([]);
  const [photos, setPhotos] = useState([]);
  const [updates, setUpdates] = useState([]);
  const [notes, setNotes] = useState([]);
  const [sightings, setSightings] = useState([]);
  const [text, setText] = useState('');
  const [err, setErr] = useState('');
  const [ok, setOk] = useState('');

  const load = useCallback(async () => {
    try {
      const [a, t, p, u] = await Promise.all([
        api.get(`/cases/${id}`), api.get(`/cases/${id}/timeline`),
        api.get(`/cases/${id}/photos`), api.get(`/cases/${id}/updates`),
      ]);
      setC(a.data.data); setTimeline(t.data.data); setPhotos(p.data.data); setUpdates(u.data.data);
      if (isStaff) {
        const n = await api.get(`/cases/${id}/notes`); setNotes(n.data.data);
        const s = await api.get('/sightings', { params: { case_id: id } }); setSightings(s.data.data);
      }
    } catch (e) { setErr(errMsg(e)); }
  }, [id, isStaff]);
  useEffect(() => { load(); }, [load]);

  async function act(fn) {
    setErr(''); setOk('');
    try { await fn(); setOk('Done'); setText(''); load(); } catch (e) { setErr(errMsg(e)); }
  }
  const status = (s, remarks) => act(() => api.patch(`/cases/${id}/status`, { status: s, remarks }));

  if (!c) return <div className="container">{err ? <p className="error">{err}</p> : 'Loading...'}</div>;
  const owner = c.reporter_id === user.id;
  const editable = owner && ['draft', 'rejected'].includes(c.status);

  return (
    <div className="container">
      <div className="card">
        <h2>{c.full_name} <span className="status">{c.status}</span></h2>
        <p><b>{c.reference_no}</b> · case ID {c.id} · age {c.age ?? 'unknown'} · {c.gender || ''} · privacy: {c.privacy_level}</p>
        <p>Last seen {new Date(c.last_seen_at).toLocaleString()} in {c.last_seen_area ? c.last_seen_area + ', ' : ''}{c.last_seen_city}</p>
        <p>{c.description}</p>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          {photos.map((p) => <img key={p.id} src={API_ROOT + p.url} alt="" style={{ height: 110, borderRadius: 6 }} />)}
        </div>
        {err && <p className="error">{err}</p>}
        {ok && <p style={{ color: '#16a34a' }}>{ok}</p>}

        {editable && <button className="btn" onClick={() => status('pending_verification', 'Please verify')}>Submit for verification</button>}

        {isStaff && c.status === 'pending_verification' && (<>
          <button className="btn" onClick={() => status('verified', text || 'Details confirmed')}>Verify</button>{' '}
          <button className="btn secondary" onClick={() => text ? status('rejected', text) : setErr('Write the rejection reason in the box below first')}>Reject</button>
        </>)}
        {isStaff && c.status === 'verified' && <button className="btn" onClick={() => status('active')}>Publish (make active)</button>}
        {isStaff && c.status === 'active' && (
          <button className="btn" onClick={() => act(() => api.post(`/cases/${id}/located`, { method: text || 'Officer verification', identity_confirmed: true }))}>Mark located (identity confirmed)</button>)}
        {isStaff && c.status === 'located' && <button className="btn" onClick={() => act(() => api.post(`/cases/${id}/reunification/start`, {}))}>Start reunification</button>}
        {isStaff && c.status === 'reunification_pending' && (
          <button className="btn" onClick={() => act(() => api.post(`/cases/${id}/reunification/complete`, { handed_to_name: text || 'Guardian', guardian_confirmed: true }))}>Complete reunification</button>)}
        {isStaff && !['closed', 'draft'].includes(c.status) && (
          <div><label>Remarks / reason / name (used by the buttons above)</label>
            <input className="input" value={text} onChange={(e) => setText(e.target.value)} /></div>)}
      </div>

      <div className="card">
        <h3>Status timeline</h3>
        {timeline.map((t, i) => (
          <div key={i} style={{ padding: '4px 0', borderBottom: '1px solid #eee' }}>
            <b>{t.to_status}</b> by {t.changed_by || '-'} · {new Date(t.changed_at).toLocaleString()} {t.remarks && `· ${t.remarks}`}
          </div>
        ))}
      </div>

      <div className="card">
        <h3>Public updates</h3>
        {updates.length === 0 && <p>No updates yet.</p>}
        {updates.map((u) => <div key={u.id}>{new Date(u.created_at).toLocaleDateString()}: {u.message}</div>)}
        {isStaff && (<>
          <input className="input" placeholder="Post a public update" value={text} onChange={(e) => setText(e.target.value)} />
          <button className="btn" onClick={() => act(() => api.post(`/cases/${id}/updates`, { message: text }))}>Post update</button>
        </>)}
      </div>

      {isStaff && (<>
        <div className="card">
          <h3>Internal notes (staff only, access is logged)</h3>
          {notes.map((n) => <div key={n.id}><b>{n.author}</b>: {n.note}</div>)}
          <input className="input" placeholder="Add an internal note" value={text} onChange={(e) => setText(e.target.value)} />
          <button className="btn" onClick={() => act(() => api.post(`/cases/${id}/notes`, { note: text }))}>Add note</button>
        </div>
        <div className="card">
          <h3>Sightings on this case</h3>
          {sightings.length === 0 && <p>No sightings.</p>}
          {sightings.map((s) => (
            <div key={s.id}>#{s.id} {new Date(s.seen_at).toLocaleString()} · {s.area || ''} {s.city} · <span className="status">{s.status}</span></div>
          ))}
        </div>
        <a className="btn" style={{ textDecoration: 'none', display: 'inline-block' }} href="#" onClick={async (e) => {
          e.preventDefault();
          const r = await api.get(`/reports/case-summary/${id}`, { responseType: 'blob' });
          const link = document.createElement('a');
          link.href = URL.createObjectURL(r.data);
          link.download = `${c.reference_no}-summary.pdf`;
          link.click();
        }}>Download case summary (PDF)</a>
      </>)}
    </div>
  );
}
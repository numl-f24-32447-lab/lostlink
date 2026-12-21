import { useEffect, useState, useCallback } from 'react';
import { useParams } from 'react-router-dom';
import api, { errMsg } from '../api/client';
import { useAuth } from '../context/AuthContext';

export default function SightingDetail() {
  const { id } = useParams();
  const { user } = useAuth();
  const isStaff = ['case_officer', 'admin'].includes(user.role);
  const [s, setS] = useState(null);
  const [text, setText] = useState('');
  const [answers, setAnswers] = useState({});
  const [err, setErr] = useState('');
  const [ok, setOk] = useState('');

  const load = useCallback(
    () => api.get(`/sightings/${id}`).then((r) => setS(r.data.data)).catch((e) => setErr(errMsg(e))),
    [id]);
  useEffect(() => { load(); }, [load]);

  async function act(fn, msg = 'Done') {
    setErr(''); setOk('');
    try { await fn(); setOk(msg); setText(''); load(); } catch (e) { setErr(errMsg(e)); }
  }
  const setStatus = (status) => act(() => api.patch(`/sightings/${id}/status`, { status, remarks: text }));

  if (!s) return <div className="container">{err ? <p className="error">{err}</p> : 'Loading...'}</div>;

  return (
    <div className="container">
      <div className="card">
        <h2>Sighting #{s.id} <span className="status">{s.status}</span></h2>
        <p>Case <b>{s.reference_no}</b></p>
        <p>Seen {new Date(s.seen_at).toLocaleString()} at {s.area ? s.area + ', ' : ''}{s.city}</p>
        <p>{s.notes}</p>
        {isStaff && <p><small>Reporter: {s.reporter_name || (s.reporter_id ? 'registered user #' + s.reporter_id : 'anonymous')} {s.reporter_contact && `· ${s.reporter_contact}`}</small></p>}
        {err && <p className="error">{err}</p>}
        {ok && <p style={{ color: '#16a34a' }}>{ok}</p>}

        {isStaff && (<>
          <label>Remarks / message to reporter</label>
          <input className="input" value={text} onChange={(e) => setText(e.target.value)} />
          {s.status === 'new' && <button className="btn" onClick={() => setStatus('under_review')}>Start review</button>}
          {['under_review', 'escalated'].includes(s.status) && (<>
            <button className="btn" onClick={() => setStatus('credible')}>Mark credible</button>{' '}
            <button className="btn secondary" onClick={() => setStatus('rejected')}>Reject (remarks required)</button>{' '}
          </>)}
          {s.status === 'under_review' && (<>
            <button className="btn secondary" onClick={() => setStatus('escalated')}>Escalate</button>{' '}
            <button className="btn secondary" onClick={() => act(() => api.post(`/sightings/${id}/info-request`, { message: text }), 'Request sent')}>Request more info</button>{' '}
          </>)}
          <button className="btn secondary" onClick={() => act(() => api.post('/flags', { target_type: 'sighting', target_id: Number(id), reason: text }), 'Flagged for moderation')}>Flag as false report</button>
        </>)}
      </div>

      <div className="card">
        <h3>Information requests</h3>
        {s.info_requests.length === 0 && <p>None.</p>}
        {s.info_requests.map((r) => (
          <div key={r.id} style={{ borderBottom: '1px solid #eee', padding: '6px 0' }}>
            <div><b>Officer asked:</b> {r.message}</div>
            {r.response && <div><b>Reply:</b> {r.response}</div>}
            {!isStaff && r.status === 'open' && (<>
              <textarea className="input" rows="2" placeholder="Your answer" value={answers[r.id] || ''}
                onChange={(e) => setAnswers({ ...answers, [r.id]: e.target.value })} />
              <button className="btn" onClick={() => act(() => api.post(`/sightings/info-requests/${r.id}/respond`, { response: answers[r.id] }), 'Reply sent')}>Send reply</button>
            </>)}
          </div>
        ))}
      </div>

      <div className="card">
        <h3>History</h3>
        {s.history.map((h, i) => (
          <div key={i}><b>{h.to_status}</b> · {new Date(h.changed_at).toLocaleString()} {h.remarks && `· ${h.remarks}`}</div>
        ))}
      </div>
    </div>
  );
}
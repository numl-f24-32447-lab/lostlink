import { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import api, { errMsg } from '../api/client';
import { useAuth } from '../context/AuthContext';

const API_ROOT = (import.meta.env.VITE_API_URL || 'http://localhost:5000/api').replace('/api', '');

export default function PublicCase() {
  const { ref } = useParams();
  const { user } = useAuth();
  const [c, setC] = useState(null);
  const [error, setError] = useState('');
  const [done, setDone] = useState('');
  const [msg, setMsg] = useState('');
  const { register, handleSubmit, reset, formState: { errors, isSubmitting } } = useForm();

  useEffect(() => {
    api.get(`/public/cases/${ref}`).then((r) => setC(r.data.data)).catch((e) => setError(errMsg(e)));
  }, [ref]);

  async function onSubmit(v) {
    setDone(''); setError('');
    try {
      await api.post(`/sightings/case/${ref}`, v);
      setDone('Thank you. Your sighting was sent to the case team.');
      reset();
    } catch (e) { setError(errMsg(e)); }
  }

  async function follow() {
    try {
      const idRes = await api.get('/cases', { params: { search: ref } });
      const id = idRes.data.data[0]?.id;
      if (!id) { setMsg('Following is not available for this case.'); return; }
      await api.post(`/cases/${id}/watch`);
      setMsg('You will be notified about credible sightings.');
    } catch (e) { setMsg(errMsg(e)); }
  }

  if (error && !c) return <div className="container"><p className="error">{error}</p></div>;
  if (!c) return <div className="container">Loading...</div>;

  return (
    <div className="container">
      <div className="card">
        <div style={{ display: 'flex', gap: 16, flexWrap: 'wrap' }}>
          {c.photo_url && <img src={API_ROOT + c.photo_url} alt="" style={{ width: 200, borderRadius: 8 }} />}
          <div>
            <h2>{c.name}</h2>
            <p>Reference: <b>{c.reference_no}</b> <span className="status">{c.status}</span></p>
            <p>Last seen in {c.last_seen_city}{c.last_seen_area ? `, ${c.last_seen_area}` : ''}</p>
            <p>Age range: {c.age_range || 'unknown'} · {c.gender || ''}</p>
            <img src={`${API_ROOT}/api/public/cases/${c.reference_no}/qr`} alt="QR code" width="120" />
            {user && <div><button className="btn secondary" onClick={follow}>Follow this case</button> <span>{msg}</span></div>}
          </div>
        </div>
      </div>

      <h3>Report a sighting</h3>
      <form className="card" onSubmit={handleSubmit(onSubmit)}>
        {done && <p style={{ color: '#16a34a' }}>{done}</p>}
        {error && <p className="error">{error}</p>}
        <label>When did you see them?</label>
        <input className="input" type="datetime-local" {...register('seen_at', { required: 'Date and time are required' })} />
        {errors.seen_at && <span className="error">{errors.seen_at.message}</span>}
        <label>City</label>
        <input className="input" {...register('city', { required: 'City is required' })} />
        {errors.city && <span className="error">{errors.city.message}</span>}
        <label>Area</label>
        <input className="input" {...register('area')} />
        <label>What did you see?</label>
        <textarea className="input" rows="3" {...register('notes')} />
        {!user && (<>
          <label>Your name (optional)</label>
          <input className="input" {...register('reporter_name')} />
          <label>Your phone or email (required)</label>
          <input className="input" {...register('reporter_contact', { required: 'Contact details are required' })} />
          {errors.reporter_contact && <span className="error">{errors.reporter_contact.message}</span>}
        </>)}
        <button className="btn" disabled={isSubmitting}>Submit sighting</button>
      </form>
    </div>
  );
}
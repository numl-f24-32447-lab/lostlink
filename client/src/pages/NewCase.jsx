import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import api, { errMsg } from '../api/client';

export default function NewCase() {
  const navigate = useNavigate();
  const [error, setError] = useState('');
  const [photo, setPhoto] = useState(null);
  const { register, handleSubmit, formState: { errors, isSubmitting } } = useForm({
    defaultValues: { privacy_level: 'limited' },
  });

  async function onSubmit(v) {
    setError('');
    const body = {
      full_name: v.full_name, gender: v.gender || null,
      age: v.age ? Number(v.age) : null, height_cm: v.height_cm ? Number(v.height_cm) : null,
      hair_color: v.hair_color, eye_color: v.eye_color, marks: v.marks, clothing: v.clothing,
      last_seen_at: v.last_seen_at, last_seen_city: v.last_seen_city, last_seen_area: v.last_seen_area,
      lat: v.lat ? Number(v.lat) : null, lng: v.lng ? Number(v.lng) : null,
      description: v.description, privacy_level: v.privacy_level,
      contacts: v.contact_name ? [{
        name: v.contact_name, relationship: v.contact_relationship, phone: v.contact_phone,
        is_guardian: !!v.is_guardian, consent_given: !!v.consent_given,
      }] : [],
    };
    try {
      const r = await api.post('/cases', body);
      const id = r.data.data.id;
      if (photo) {
        const fd = new FormData(); fd.append('photo', photo);
        await api.post(`/cases/${id}/photos`, fd);
      }
      navigate(`/cases/${id}`);
    } catch (e) { setError(errMsg(e)); }
  }

  const Field = ({ name, label, type = 'text', rules, ...p }) => (
    <div>
      <label>{label}</label>
      <input className="input" type={type} {...register(name, rules)} {...p} />
      {errors[name] && <span className="error">{errors[name].message}</span>}
    </div>
  );

  return (
    <div className="container">
      <h2>Report a missing person</h2>
      <form className="card" onSubmit={handleSubmit(onSubmit)}>
        {error && <p className="error">{error}</p>}
        <h3>Identity</h3>
        <div className="grid">
          <Field name="full_name" label="Full name *" rules={{ required: 'Name is required', minLength: { value: 2, message: 'Too short' } }} />
          <Field name="age" label="Age" type="number" rules={{ min: { value: 0, message: 'Invalid age' }, max: { value: 120, message: 'Invalid age' } }} />
          <div>
            <label>Gender</label>
            <select className="input" {...register('gender')}>
              <option value="">Not specified</option><option value="male">Male</option>
              <option value="female">Female</option><option value="other">Other</option>
            </select>
          </div>
          <Field name="height_cm" label="Height (cm)" type="number" />
          <Field name="hair_color" label="Hair colour" />
          <Field name="eye_color" label="Eye colour" />
        </div>
        <label>Distinguishing marks</label><textarea className="input" rows="2" {...register('marks')} />
        <label>Clothing when last seen</label><textarea className="input" rows="2" {...register('clothing')} />

        <h3>Last seen</h3>
        <div className="grid">
          <Field name="last_seen_at" label="Date and time *" type="datetime-local" rules={{ required: 'Required' }} />
          <Field name="last_seen_city" label="City *" rules={{ required: 'City is required' }} />
          <Field name="last_seen_area" label="Area" />
          <Field name="lat" label="Latitude (optional)" type="number" step="any" />
          <Field name="lng" label="Longitude (optional)" type="number" step="any" />
        </div>
        <label>Description</label><textarea className="input" rows="3" {...register('description')} />

        <h3>Privacy</h3>
        <select className="input" {...register('privacy_level')}>
          <option value="public">Public: name and area shown</option>
          <option value="limited">Limited: initials only</option>
          <option value="restricted">Restricted: hidden from public</option>
        </select>

        <h3>Family contact and consent</h3>
        <div className="grid">
          <Field name="contact_name" label="Contact name" />
          <Field name="contact_relationship" label="Relationship" />
          <Field name="contact_phone" label="Phone" />
        </div>
        <label><input type="checkbox" {...register('is_guardian')} /> This person is the legal guardian</label>
        <label><input type="checkbox" {...register('consent_given')} /> Consent given to share this case with authorized staff</label>

        <h3>Photo</h3>
        <input type="file" accept="image/*" onChange={(e) => setPhoto(e.target.files[0])} />
        <div><button className="btn" disabled={isSubmitting}>Save as draft</button></div>
      </form>
    </div>
  );
}
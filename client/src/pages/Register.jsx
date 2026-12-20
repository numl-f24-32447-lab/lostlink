import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { useAuth } from '../context/AuthContext';
import { errMsg } from '../api/client';

export default function Register() {
  const { register: signup } = useAuth();
  const navigate = useNavigate();
  const [error, setError] = useState('');
  const { register, handleSubmit, formState: { errors, isSubmitting } } = useForm({
    defaultValues: { role: 'family_reporter' },
  });

  async function onSubmit(v) {
    setError('');
    try { await signup(v); navigate('/dashboard'); }
    catch (e) { setError(errMsg(e)); }
  }

  return (
    <div className="container narrow">
      <h2>Create account</h2>
      <form className="card" onSubmit={handleSubmit(onSubmit)}>
        {error && <p className="error">{error}</p>}
        <label>Full name</label>
        <input className="input" {...register('name', { required: 'Name is required', minLength: { value: 2, message: 'Too short' } })} />
        {errors.name && <span className="error">{errors.name.message}</span>}
        <label>Email</label>
        <input className="input" {...register('email', { required: 'Email is required', pattern: { value: /^\S+@\S+\.\S+$/, message: 'Invalid email' } })} />
        {errors.email && <span className="error">{errors.email.message}</span>}
        <label>Phone (optional)</label>
        <input className="input" {...register('phone')} />
        <label>Password</label>
        <input className="input" type="password" {...register('password', { required: 'Password is required', minLength: { value: 8, message: 'At least 8 characters' } })} />
        {errors.password && <span className="error">{errors.password.message}</span>}
        <label>I am a</label>
        <select className="input" {...register('role')}>
          <option value="family_reporter">Family reporter</option>
          <option value="volunteer">Volunteer</option>
          <option value="case_officer">Case officer (needs admin approval)</option>
          <option value="org_partner">Organization partner (needs admin approval)</option>
        </select>
        <button className="btn" disabled={isSubmitting}>Register</button>
      </form>
    </div>
  );
}
import { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { useAuth } from '../context/AuthContext';
import { errMsg } from '../api/client';

export default function Login() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const [error, setError] = useState('');
  const { register, handleSubmit, formState: { errors, isSubmitting } } = useForm();

  async function onSubmit(v) {
    setError('');
    try { await login(v.email, v.password); navigate('/dashboard'); }
    catch (e) { setError(errMsg(e)); }
  }

  return (
    <div className="container narrow">
      <h2>Login</h2>
      <form className="card" onSubmit={handleSubmit(onSubmit)}>
        {error && <p className="error">{error}</p>}
        <label>Email</label>
        <input className="input" {...register('email', { required: 'Email is required' })} />
        {errors.email && <span className="error">{errors.email.message}</span>}
        <label>Password</label>
        <input className="input" type="password" {...register('password', { required: 'Password is required' })} />
        {errors.password && <span className="error">{errors.password.message}</span>}
        <button className="btn" disabled={isSubmitting}>Login</button>
        <p>No account? <Link to="/register">Register</Link></p>
      </form>
    </div>
  );
}
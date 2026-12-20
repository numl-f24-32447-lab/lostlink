import axios from 'axios';

const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || 'http://localhost:5000/api',
});

api.interceptors.request.use((cfg) => {
  const token = localStorage.getItem('token');
  if (token) cfg.headers.Authorization = `Bearer ${token}`;
  return cfg;
});

// Turns any API error into one readable message
export function errMsg(e) {
  const d = e.response?.data;
  if (d?.errors?.length) return d.errors.map((x) => x.message).join(', ');
  return d?.message || 'Something went wrong. Is the server running?';
}

export default api;
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import api from '../api/client';
import Pagination from '../components/Pagination';

export default function Notifications() {
  const [rows, setRows] = useState([]);
  const [meta, setMeta] = useState(null);

  async function load(page = 1) {
    const r = await api.get('/notifications', { params: { page, limit: 10 } });
    setRows(r.data.data); setMeta(r.data.meta);
  }
  useEffect(() => { load(1); }, []);

  async function markAll() { await api.patch('/notifications/read-all'); load(1); }
  async function markOne(id) { await api.patch(`/notifications/${id}/read`); load(meta?.page || 1); }

  return (
    <div className="container">
      <h2>Notifications {meta && `(${meta.unread} unread)`}</h2>
      <button className="btn secondary" onClick={markAll}>Mark all as read</button>
      {rows.length === 0 && <p>No notifications yet.</p>}
      {rows.map((n) => (
        <div key={n.id} className="card" style={{ marginTop: 12, opacity: n.is_read ? 0.6 : 1 }}>
          <b>{n.title}</b>
          <div>{n.message}</div>
          <small>{new Date(n.created_at).toLocaleString()}</small>
          {n.link && <div><Link to={n.link.startsWith('/admin') ? '/admin' : n.link}>Open</Link></div>}
          {!n.is_read && <div><button className="btn small" style={{ marginLeft: 0 }} onClick={() => markOne(n.id)}>Mark read</button></div>}
        </div>
      ))}
      <Pagination meta={meta} onPage={load} />
    </div>
  );
}
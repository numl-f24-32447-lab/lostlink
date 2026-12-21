import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import api from '../api/client';

export default function Navbar() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [unread, setUnread] = useState(0);

  useEffect(() => {
    if (!user) return;
    const load = () =>
      api.get('/notifications?limit=1').then((r) => setUnread(r.data.meta.unread)).catch(() => {});
    load();
    const t = setInterval(load, 30000);
    return () => clearInterval(t);
  }, [user]);

  return (
    <nav className="nav">
      <Link to="/" className="brand">Lost Link</Link>
      <div className="nav-links">
        <Link to="/">Search</Link>
        {user && <Link to="/dashboard">Dashboard</Link>}
        {user && ['family_reporter', 'case_officer', 'admin'].includes(user.role) && <Link to="/cases">Cases</Link>}
        {user && ['case_officer', 'admin', 'volunteer'].includes(user.role) && <Link to="/sightings">Sightings</Link>}
        {user && ['volunteer', 'org_partner'].includes(user.role) && <Link to="/tasks">Tasks</Link>}
        {user && user.role === 'org_partner' && <Link to="/organization">Organization</Link>}
        {user && ['case_officer', 'admin'].includes(user.role) && <Link to="/flags">Flags</Link>}
        {user && user.role === 'admin' && <Link to="/admin">Admin</Link>}
        {user && <Link to="/notifications">Notifications{unread > 0 && <span className="badge">{unread}</span>}</Link>}
        {!user && <Link to="/login">Login</Link>}
        {!user && <Link to="/register">Register</Link>}
        {user && (
          <button className="btn small" onClick={() => { logout(); navigate('/'); }}>
            Logout ({user.role})
          </button>
        )}
      </div>
    </nav>
  );
}
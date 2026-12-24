
import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import api from '../api/client';

export default function Navbar() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const [unread, setUnread] = useState(0);
  const [menuOpen, setMenuOpen] = useState(false);

  useEffect(() => {
    if (!user) {
      setUnread(0);
      return;
    }

    const load = () => {
      api.get('/notifications?limit=1')
        .then(response => setUnread(response.data.meta?.unread || 0))
        .catch(() => {});
    };

    load();

    const timer = setInterval(load, 30000);
    return () => clearInterval(timer);
  }, [user]);

  function closeMenu() {
    setMenuOpen(false);
  }

  function handleLogout() {
    closeMenu();
    logout();
    navigate('/');
  }

  const hasRole = (...roles) => user && roles.includes(user.role);

  return (
    <header className="site-header">
      <nav className="nav home-container" aria-label="Main navigation">

        {/* BRAND */}
        <Link to="/" className="brand" onClick={closeMenu}>
          <span className="brand-symbol">
            <span className="brand-symbol-one" />
            <span className="brand-symbol-two" />
            <span className="brand-symbol-three" />
          </span>

          <span className="brand-name">
            LOST<span>LINK</span>
            <small>FINDING HOPE. RECONNECTING FAMILIES.</small>
          </span>
        </Link>

        {/* MOBILE MENU BUTTON */}
        <button
          type="button"
          className={`mobile-menu-toggle ${menuOpen ? 'menu-active' : ''}`}
          onClick={() => setMenuOpen(!menuOpen)}
          aria-label={menuOpen ? 'Close navigation menu' : 'Open navigation menu'}
          aria-expanded={menuOpen}
        >
          <span />
          <span />
          <span />
        </button>

        {/* NAVIGATION */}
        <div className={`nav-links ${menuOpen ? 'mobile-open' : ''}`}>

          <Link to="/" onClick={closeMenu}>Home</Link>

          {user && (
            <Link to="/dashboard" onClick={closeMenu}>Dashboard</Link>
          )}

          {user && (
            <Link to="/map" onClick={closeMenu}>Map</Link>
          )}

          {hasRole('family_reporter', 'case_officer', 'admin', 'org_partner') && (
            <Link to="/cases" onClick={closeMenu}>Cases</Link>
          )}

          {hasRole('case_officer', 'admin', 'volunteer') && (
            <Link to="/sightings" onClick={closeMenu}>Sightings</Link>
          )}

          {hasRole('volunteer', 'org_partner') && (
            <Link to="/tasks" onClick={closeMenu}>Tasks</Link>
          )}

          {hasRole('org_partner') && (
            <Link to="/organization" onClick={closeMenu}>Organization</Link>
          )}

          {hasRole('org_partner') && (
            <Link to="/referrals" onClick={closeMenu}>Referrals</Link>
          )}

          {hasRole('case_officer', 'admin') && (
            <Link to="/flags" onClick={closeMenu}>Flags</Link>
          )}

          {hasRole('admin') && (
            <Link to="/admin" onClick={closeMenu}>Admin</Link>
          )}

          {hasRole('admin') && (
            <Link to="/audit-logs" onClick={closeMenu}>Audit Logs</Link>
          )}

          {hasRole('admin', 'case_officer') && (
            <Link to="/reports" onClick={closeMenu}>Reports</Link>
          )}

          {hasRole('case_officer', 'admin') && (
            <Link to="/case-search" onClick={closeMenu}>Advanced Search</Link>
          )}

          {hasRole('case_officer', 'admin') && (
            <Link to="/duplicate-cases" onClick={closeMenu}>Duplicate Detection</Link>
          )}

          {user && (
            <Link to="/notifications" onClick={closeMenu}>
              Notifications
              {unread > 0 && (
                <span className="badge">{unread}</span>
              )}
            </Link>
          )}

          {/* ACCOUNT ACTIONS */}
          <div className="nav-account">
            {!user ? (
              <>
                <Link
                  to="/login"
                  className="nav-login"
                  onClick={closeMenu}
                >
                  Login
                </Link>

                <Link
                  to="/register"
                  className="nav-register"
                  onClick={closeMenu}
                >
                  Get Started <span>→</span>
                </Link>
              </>
            ) : (
              <>
                <span className="nav-user-role">
                  {user.role?.replaceAll('_', ' ')}
                </span>

                <button
                  type="button"
                  className="nav-logout"
                  onClick={handleLogout}
                >
                  Logout
                </button>
              </>
            )}
          </div>
        </div>
      </nav>
    </header>
  );
}

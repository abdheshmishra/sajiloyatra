import { useEffect, useState } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import Icon from '../../components/Icon';
import Logo from '../../components/Logo';
import { useAuth } from '../../context/AuthContext';

const LINKS = [
  { to: '/admin', label: 'Dashboard', icon: 'grid', end: true },
  { to: '/admin/bookings', label: 'Bookings', icon: 'ticket' },
  { to: '/admin/trips', label: 'Trips & schedule', icon: 'calendar' },
  { to: '/admin/buses', label: 'Buses', icon: 'bus' },
  { to: '/admin/routes', label: 'Routes & stops', icon: 'route' },
  { to: '/admin/operators', label: 'Operators', icon: 'building' },
  { to: '/admin/cities', label: 'Cities', icon: 'pin' },
  { to: '/admin/users', label: 'Customers', icon: 'users' },
];

// The admin panel frame: dark sidebar on the left, page content on the right.
export default function AdminLayout() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const [open, setOpen] = useState(false);

  useEffect(() => setOpen(false), [pathname]);

  return (
    <div className="admin-shell">
      <aside className={`admin-sidebar ${open ? 'open' : ''}`}>
        <div className="admin-brand">
          <Logo light to="/admin" />
          <span className="admin-tag">Admin</span>
        </div>
        <nav aria-label="Admin">
          {LINKS.map((l) => (
            <NavLink key={l.to} to={l.to} end={l.end}>
              <Icon name={l.icon} size={18} /> {l.label}
            </NavLink>
          ))}
        </nav>
        <div className="admin-side-foot">
          <Link to="/"><Icon name="globe" size={18} /> View website</Link>
          <button onClick={() => { logout(); navigate('/'); }}><Icon name="logout" size={18} /> Log out</button>
        </div>
      </aside>
      {open && <div className="admin-overlay" onClick={() => setOpen(false)} />}

      <div className="admin-main">
        <header className="admin-topbar">
          <button className="menu-toggle" onClick={() => setOpen(true)} aria-label="Open menu"><Icon name="menu" size={22} /></button>
          <div className="spacer" />
          <span className="avatar">{user.fullName.charAt(0)}</span>
          <span className="admin-user">{user.fullName}</span>
        </header>
        <div className="admin-content">
          <Outlet />
        </div>
      </div>
    </div>
  );
}

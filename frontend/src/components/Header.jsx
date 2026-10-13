import { useEffect, useRef, useState } from 'react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { formatPhone } from '../utils/phone';
import Icon from './Icon';
import Logo from './Logo';

// Top navigation bar shown on every customer page.
// On phones the links collapse into a menu opened by the ☰ button.
export default function Header() {
  const { user, isAdmin, logout } = useAuth();
  const [menuOpen, setMenuOpen] = useState(false);
  const [userOpen, setUserOpen] = useState(false);
  const userRef = useRef(null);
  const location = useLocation();
  const navigate = useNavigate();

  // Close menus when the page changes.
  useEffect(() => {
    setMenuOpen(false);
    setUserOpen(false);
  }, [location.pathname]);

  // Close the user dropdown when clicking anywhere else or pressing Escape.
  useEffect(() => {
    if (!userOpen) return;
    const onClick = (e) => !userRef.current?.contains(e.target) && setUserOpen(false);
    const onKey = (e) => e.key === 'Escape' && setUserOpen(false);
    document.addEventListener('mousedown', onClick);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onClick);
      document.removeEventListener('keydown', onKey);
    };
  }, [userOpen]);

  const handleLogout = () => {
    logout();
    navigate('/');
  };

  // A brand-new customer has no name until they finish the last login step.
  const displayName = user?.fullName?.trim() || 'Traveller';

  return (
    <header className="site-header">
      <div className="container header-inner">
        <Logo />

        <nav className={`main-nav ${menuOpen ? 'open' : ''}`} aria-label="Main">
          <NavLink to="/" end>Bus tickets</NavLink>
          <NavLink to="/print-ticket">Print ticket</NavLink>
          <NavLink to="/my-bookings">My bookings</NavLink>
          <NavLink to="/help">Help</NavLink>
          {!user && (
            <div className="nav-auth-mobile">
              <Link to="/login" className="btn btn-primary btn-block">Log in / Sign up</Link>
            </div>
          )}
        </nav>

        <div className="header-actions">
          <a href="tel:+9779807854026" className="header-phone">
            <Icon name="headset" size={18} />
            <span>9807854026</span>
          </a>

          {user ? (
            <div className="user-menu" ref={userRef}>
              <button
                className="user-trigger"
                onClick={() => setUserOpen((o) => !o)}
                aria-expanded={userOpen}
                aria-haspopup="menu"
              >
                <span className="avatar">{displayName.charAt(0).toUpperCase()}</span>
                <span className="user-name">{displayName.split(' ')[0]}</span>
                <Icon name="chevron-down" size={16} />
              </button>
              {userOpen && (
                <div className="dropdown" role="menu">
                  <div className="dropdown-head">
                    <strong>{displayName}</strong>
                    <span>{isAdmin ? user.email : `+977 ${formatPhone(user.phone)}`}</span>
                  </div>
                  {isAdmin && (
                    <Link to="/admin" role="menuitem"><Icon name="grid" size={18} /> Admin panel</Link>
                  )}
                  <Link to="/my-bookings" role="menuitem"><Icon name="ticket" size={18} /> My bookings</Link>
                  <Link to="/profile" role="menuitem"><Icon name="user" size={18} /> Profile</Link>
                  <button onClick={handleLogout} role="menuitem"><Icon name="logout" size={18} /> Log out</button>
                </div>
              )}
            </div>
          ) : (
            <div className="header-auth">
              <Link to="/login" className="btn btn-primary">
                <Icon name="phone" size={18} /> Log in / Sign up
              </Link>
            </div>
          )}

          <button
            className="menu-toggle"
            onClick={() => setMenuOpen((o) => !o)}
            aria-label={menuOpen ? 'Close menu' : 'Open menu'}
            aria-expanded={menuOpen}
          >
            <Icon name={menuOpen ? 'x' : 'menu'} size={24} />
          </button>
        </div>
      </div>
    </header>
  );
}

import { Link } from 'react-router-dom';

// The brand mark: a small bus badge + "SajiloYatra" wordmark.
// `light` switches the text to white for dark backgrounds (footer, admin sidebar).
export default function Logo({ light = false, to = '/' }) {
  return (
    <Link to={to} className={`logo ${light ? 'logo-light' : ''}`} aria-label="SajiloYatra home">
      <svg width="36" height="36" viewBox="0 0 64 64" aria-hidden="true">
        <rect width="64" height="64" rx="16" fill="#D7263D" />
        <path d="M16 40V22a6 6 0 0 1 6-6h20a6 6 0 0 1 6 6v18a3 3 0 0 1-3 3H19a3 3 0 0 1-3-3z" fill="#fff" />
        <rect x="20" y="21" width="24" height="9" rx="2" fill="#0B2A5B" />
        <circle cx="23" cy="37" r="2.5" fill="#0B2A5B" />
        <circle cx="41" cy="37" r="2.5" fill="#0B2A5B" />
        <rect x="19" y="43" width="6" height="5" rx="1.5" fill="#fff" />
        <rect x="39" y="43" width="6" height="5" rx="1.5" fill="#fff" />
      </svg>
      <span className="logo-text">
        <span className="logo-sajilo">Sajilo</span><span className="logo-yatra">Yatra</span>
      </span>
    </Link>
  );
}

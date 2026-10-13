import { Link } from 'react-router-dom';
import { todayISO, addDaysISO } from '../utils/format';
import Icon from './Icon';
import Logo from './Logo';

// City ids match the seed data order (Kathmandu = 1, Pokhara = 2, ...). The links open a
// search for tomorrow, which is the most common thing travellers look for.
const ROUTES = [
  { from: 1, to: 2, label: 'Kathmandu to Pokhara' },
  { from: 1, to: 3, label: 'Kathmandu to Chitwan' },
  { from: 1, to: 4, label: 'Kathmandu to Lumbini' },
  { from: 1, to: 6, label: 'Kathmandu to Biratnagar' },
  { from: 1, to: 7, label: 'Kathmandu to Kakarbhitta' },
  { from: 2, to: 1, label: 'Pokhara to Kathmandu' },
];

export default function Footer() {
  const tomorrow = addDaysISO(todayISO(), 1);

  return (
    <footer className="site-footer">
      <div className="container footer-grid">
        <div className="footer-brand">
          <Logo light />
          <p>
            Book bus tickets across Nepal in under a minute. Pick your seat, get an instant
            e-ticket and travel <em>sajilo</em>.
          </p>
          <div className="social">
            <a href="https://facebook.com" aria-label="Facebook" target="_blank" rel="noreferrer"><Icon name="facebook" /></a>
            <a href="https://instagram.com" aria-label="Instagram" target="_blank" rel="noreferrer"><Icon name="instagram" /></a>
            <a href="/" aria-label="Website"><Icon name="globe" /></a>
          </div>
        </div>

        <div>
          <h3>Popular routes</h3>
          <ul>
            {ROUTES.map((r) => (
              <li key={r.label}>
                <Link to={`/search?from=${r.from}&to=${r.to}&date=${tomorrow}`}>{r.label}</Link>
              </li>
            ))}
          </ul>
        </div>

        <div>
          <h3>Support</h3>
          <ul>
            <li><Link to="/help">Help &amp; FAQs</Link></li>
            <li><Link to="/print-ticket">Print or find a ticket</Link></li>
            <li><Link to="/terms#cancellation">Cancellation policy</Link></li>
            <li><Link to="/contact">Contact us</Link></li>
          </ul>
        </div>

        <div>
          <h3>Company</h3>
          <ul>
            <li><Link to="/about">About SajiloYatra</Link></li>
            <li><Link to="/terms">Terms &amp; conditions</Link></li>
            <li><Link to="/privacy">Privacy policy</Link></li>
          </ul>
          <h3 className="mt-3">Contact</h3>
          <ul className="footer-contact">
            <li><Icon name="phone" size={16} /> 01-5970000</li>
            <li><Icon name="mail" size={16} /> support@sajiloyatra.com</li>
            <li><Icon name="pin" size={16} /> New Baneshwor, Kathmandu</li>
          </ul>
        </div>
      </div>

      <div className="footer-bottom">
        <div className="container footer-bottom-inner">
          <span>© {new Date().getFullYear()} SajiloYatra. All rights reserved.</span>
          <span>Made with care in Nepal</span>
        </div>
      </div>
    </footer>
  );
}

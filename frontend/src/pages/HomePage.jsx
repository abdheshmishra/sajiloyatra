import { Link } from 'react-router-dom';
import { api } from '../api/client';
import FaqList from '../components/FaqList';
import { Rating } from '../components/Feedback';
import Icon from '../components/Icon';
import SearchForm from '../components/SearchForm';
import { useApi } from '../hooks/useApi';
import { addDaysISO, formatDuration, formatMoney, todayISO } from '../utils/format';

const STEPS = [
  { icon: 'search', title: 'Search', text: 'Enter your route and travel date to see every bus.' },
  { icon: 'seat', title: 'Choose seats', text: 'Pick your seats on a live seat map and your boarding point.' },
  { icon: 'user', title: 'Add passengers', text: 'Enter passenger names and your contact number.' },
  { icon: 'ticket', title: 'Get your e-ticket', text: 'Your ticket is ready instantly. Show it when you board.' },
];

const FEATURES = [
  { icon: 'bolt', title: 'Live seat availability', text: 'See exactly which seats are free, right now.' },
  { icon: 'shield', title: 'Trusted operators', text: 'Rated bus companies on Nepal’s busiest routes.' },
  { icon: 'ticket', title: 'Instant e-ticket', text: 'No queues at the bus park. Your phone is your ticket.' },
  { icon: 'refresh', title: 'Easy cancellation', text: 'Cancel online up to 2 hours before departure.' },
  { icon: 'wallet', title: 'Pay at counter', text: 'Reserve now, pay cash when you board. eSewa and Khalti coming soon.' },
  { icon: 'headset', title: 'Help when you need it', text: 'Our support team is here from 6 AM to 10 PM, every day.' },
];

export default function HomePage() {
  const routes = useApi(() => api.popularRoutes());
  const stats = useApi(() => api.stats());
  const operators = useApi(() => api.operators());
  const tomorrow = addDaysISO(todayISO(), 1);

  return (
    <>
      {/* ---------- Hero with search ---------- */}
      <section className="hero">
        <div className="hero-bg" aria-hidden="true">
          <svg viewBox="0 0 1440 320" preserveAspectRatio="none" className="hero-mountains">
            <path fill="rgba(255,255,255,0.06)" d="M0 260 L120 170 L210 220 L330 90 L450 200 L560 120 L690 230 L820 60 L950 190 L1060 110 L1190 210 L1310 130 L1440 200 V320 H0Z" />
            <path fill="rgba(255,255,255,0.10)" d="M0 290 L160 210 L280 260 L420 170 L560 250 L700 180 L860 270 L1000 190 L1150 260 L1300 200 L1440 250 V320 H0Z" />
            <path fill="#F5F7FB" d="M0 320 L0 300 Q720 250 1440 300 L1440 320Z" />
            <path fill="#fff" d="M820 60 L800 85 L812 82 L820 92 L830 80 L842 86Z M330 90 L314 112 L326 108 L334 116 L342 106Z" opacity="0.8" />
          </svg>
        </div>
        <div className="container hero-inner">
          <div className="hero-copy">
            <span className="hero-eyebrow"><Icon name="bus" size={16} /> Nepal’s easy bus booking</span>
            <h1>Book bus tickets across Nepal <span>in a minute</span></h1>
            <p className="hero-np">सजिलो यात्रा, सजिलो बुकिङ</p>
          </div>
          <div className="search-card">
            <SearchForm />
          </div>
        </div>
      </section>

      {/* ---------- Trust numbers ---------- */}
      <section className="container" aria-label="SajiloYatra in numbers">
        <div className="trust-bar">
          {[
            { icon: 'route', value: stats.data?.routes, label: 'Routes' },
            { icon: 'building', value: stats.data?.operators, label: 'Bus operators' },
            { icon: 'bus', value: stats.data?.buses, label: 'Buses' },
            { icon: 'ticket', value: stats.data ? new Intl.NumberFormat('en-IN').format(stats.data.ticketsSold) : null, label: 'Seats booked' },
          ].map((s) => (
            <div className="trust-item" key={s.label}>
              <span className="trust-icon"><Icon name={s.icon} size={22} /></span>
              <div>
                <strong>{s.value ?? '–'}</strong>
                <span>{s.label}</span>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* ---------- Popular routes ---------- */}
      <section className="section container">
        <div className="section-head">
          <div>
            <h2>Popular routes</h2>
            <p>Most booked journeys this week. Tap a route to see tomorrow’s buses.</p>
          </div>
        </div>
        <div className="route-grid">
          {routes.loading && Array.from({ length: 6 }).map((_, i) => <div className="route-card skeleton" key={i} />)}
          {routes.data?.map((r) => (
            <Link key={r.routeId} className="route-card" to={`/search?from=${r.fromCityId}&to=${r.toCityId}&date=${tomorrow}`}>
              <div className="route-cities">
                <span>{r.fromCity}</span>
                <span className="route-arrow"><Icon name="arrow-right" size={18} /></span>
                <span>{r.toCity}</span>
              </div>
              <div className="route-meta">
                <span><Icon name="clock" size={15} /> {formatDuration(r.durationMinutes)}</span>
                <span><Icon name="route" size={15} /> {r.distanceKm} km</span>
                <span><Icon name="bus" size={15} /> {r.dailyDepartures} buses daily</span>
              </div>
              <div className="route-price">
                {r.startingFare != null && <>From <strong>{formatMoney(r.startingFare)}</strong></>}
                <span className="route-cta">View buses <Icon name="chevron-right" size={16} /></span>
              </div>
            </Link>
          ))}
        </div>
      </section>

      {/* ---------- How it works ---------- */}
      <section className="section section-alt">
        <div className="container">
          <div className="section-head center">
            <h2>Book in 4 easy steps</h2>
            <p>No more queues at the bus park.</p>
          </div>
          <ol className="steps">
            {STEPS.map((s, i) => (
              <li key={s.title} className="step">
                <span className="step-num">{i + 1}</span>
                <span className="step-icon"><Icon name={s.icon} size={26} /></span>
                <h3>{s.title}</h3>
                <p>{s.text}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      {/* ---------- Why us ---------- */}
      <section className="section container">
        <div className="section-head center">
          <h2>Why travellers choose SajiloYatra</h2>
        </div>
        <div className="feature-grid">
          {FEATURES.map((f) => (
            <div key={f.title} className="feature">
              <span className="feature-icon"><Icon name={f.icon} size={24} /></span>
              <div>
                <h3>{f.title}</h3>
                <p>{f.text}</p>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* ---------- Operators ---------- */}
      {operators.data?.length > 0 && (
        <section className="section section-alt">
          <div className="container">
            <div className="section-head">
              <div>
                <h2>Our bus partners</h2>
                <p>Trusted operators running daily services across Nepal.</p>
              </div>
            </div>
            <div className="operator-grid">
              {operators.data.map((o) => (
                <div className="operator-card" key={o.id}>
                  <span className="operator-initials">{o.name.split(' ').slice(0, 2).map((w) => w[0]).join('')}</span>
                  <div>
                    <strong>{o.name}</strong>
                    <span className="muted">{o.busCount} buses</span>
                  </div>
                  <Rating value={o.rating} />
                </div>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* ---------- Ticket help band ---------- */}
      <section className="container">
        <div className="cta-band">
          <div>
            <h2>Already booked?</h2>
            <p>Find, print or cancel your ticket with your ticket code and mobile number.</p>
          </div>
          <div className="cta-actions">
            <Link to="/print-ticket" className="btn btn-light btn-lg"><Icon name="printer" /> Print ticket</Link>
            <Link to="/my-bookings" className="btn btn-outline-light btn-lg">My bookings</Link>
          </div>
        </div>
      </section>

      {/* ---------- FAQ ---------- */}
      <section className="section container narrow">
        <div className="section-head center">
          <h2>Frequently asked questions</h2>
        </div>
        <FaqList />
      </section>
    </>
  );
}

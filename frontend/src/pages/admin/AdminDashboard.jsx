import { Link } from 'react-router-dom';
import { api } from '../../api/client';
import { ErrorBox, PageLoader, StatusBadge } from '../../components/Feedback';
import Icon from '../../components/Icon';
import { useApi } from '../../hooks/useApi';
import { formatDate, formatDateShort, formatMoney, formatTimestamp } from '../../utils/format';

// Revenue for the last 7 days as a simple bar chart. One series, so one colour and no legend;
// hovering a bar shows the exact numbers, and a hidden table gives screen readers the same data.
function SalesChart({ days }) {
  const max = Math.max(...days.map((d) => d.revenue), 1);
  return (
    <figure className="sales-chart">
      <div className="chart-plot" aria-hidden="true">
        {[1, 0.5].map((f) => (
          <div key={f} className="chart-grid" style={{ bottom: `${f * 100}%` }}>
            <span>{formatMoney(Math.round(max * f))}</span>
          </div>
        ))}
        {days.map((d) => (
          <div key={d.date} className="chart-col" tabIndex={0}>
            <div className="chart-bar" style={{ height: `${(d.revenue / max) * 100}%` }} />
            <div className="chart-tip">
              <strong>{formatDate(d.date)}</strong>
              <span>{formatMoney(d.revenue)}</span>
              <span>{d.bookings} bookings</span>
            </div>
          </div>
        ))}
      </div>
      <div className="chart-x" aria-hidden="true">
        {days.map((d) => <span key={d.date}>{formatDateShort(d.date)}</span>)}
      </div>
      <table className="sr-only">
        <caption>Revenue for the last 7 days</caption>
        <thead><tr><th>Date</th><th>Bookings</th><th>Revenue</th></tr></thead>
        <tbody>
          {days.map((d) => <tr key={d.date}><td>{d.date}</td><td>{d.bookings}</td><td>{d.revenue}</td></tr>)}
        </tbody>
      </table>
    </figure>
  );
}

export default function AdminDashboard() {
  const { data, loading, error, reload } = useApi(() => api.admin.dashboard());

  if (loading) return <PageLoader />;
  if (error) return <ErrorBox error={error} onRetry={reload} />;

  const tiles = [
    { label: 'Bookings today', value: data.bookingsToday, icon: 'ticket' },
    { label: 'Revenue today', value: formatMoney(data.revenueToday), icon: 'money' },
    { label: 'Revenue this month', value: formatMoney(data.revenueThisMonth), icon: 'chart' },
    { label: 'Seats sold today', value: data.seatsSoldToday, icon: 'seat' },
    { label: 'Trips today', value: data.tripsToday, icon: 'bus' },
    { label: 'Unpaid (to collect)', value: formatMoney(data.unpaidAmount), icon: 'wallet' },
  ];

  return (
    <>
      <div className="page-head">
        <div>
          <h1>Dashboard</h1>
          <p className="muted">{data.activeBuses} active buses · {data.customers} customers</p>
        </div>
        <button className="btn btn-outline" onClick={reload}><Icon name="refresh" size={18} /> Refresh</button>
      </div>

      <div className="stat-grid">
        {tiles.map((t) => (
          <div className="stat-tile" key={t.label}>
            <span className="stat-icon"><Icon name={t.icon} size={20} /></span>
            <span className="stat-label">{t.label}</span>
            <strong className="stat-value">{t.value}</strong>
          </div>
        ))}
      </div>

      <div className="admin-grid">
        <section className="card">
          <h2>Revenue, last 7 days</h2>
          <SalesChart days={data.last7Days} />
        </section>

        <section className="card">
          <div className="card-head">
            <h2>Recent bookings</h2>
            <Link to="/admin/bookings" className="link-like">View all <Icon name="chevron-right" size={16} /></Link>
          </div>
          <ul className="recent-list">
            {data.recentBookings.map((b) => (
              <li key={b.id}>
                <div>
                  <strong>{b.contactName}</strong>
                  <span className="muted small">{b.fromCity} → {b.toCity} · {formatDateShort(b.travelDate)} · {b.seatLabels.join(', ')}</span>
                  <span className="muted tiny">{b.ticketCode} · {formatTimestamp(b.createdAt)}</span>
                </div>
                <div className="right">
                  <strong>{formatMoney(b.totalAmount)}</strong>
                  <StatusBadge status={b.status === 'Confirmed' ? b.paymentStatus : b.status} />
                </div>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </>
  );
}

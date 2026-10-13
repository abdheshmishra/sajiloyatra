import Icon from './Icon';

// Small building blocks for loading, empty and error states, used on every page.

export function Spinner({ size = 20 }) {
  return <span className="spinner" style={{ width: size, height: size }} aria-hidden="true" />;
}

export function PageLoader({ label = 'Loading…' }) {
  return (
    <div className="page-loader" role="status">
      <Spinner size={32} />
      <span>{label}</span>
    </div>
  );
}

export function ErrorBox({ error, onRetry }) {
  if (!error) return null;
  return (
    <div className="alert alert-error" role="alert">
      <Icon name="alert" size={18} />
      <span>{error.message ?? String(error)}</span>
      {onRetry && <button className="btn btn-sm btn-outline" onClick={onRetry}>Try again</button>}
    </div>
  );
}

export function EmptyState({ icon = 'bus', title, children, action }) {
  return (
    <div className="empty-state">
      <div className="empty-icon"><Icon name={icon} size={36} /></div>
      <h3>{title}</h3>
      {children && <p>{children}</p>}
      {action}
    </div>
  );
}

/** Coloured pill for booking / payment status. */
export function StatusBadge({ status }) {
  const tone = {
    Confirmed: 'success', Paid: 'success',
    Pending: 'warning', Unpaid: 'warning',
    Cancelled: 'danger', Expired: 'muted', Refunded: 'info',
  }[status] ?? 'muted';
  return <span className={`badge badge-${tone}`}>{status}</span>;
}

export function Rating({ value }) {
  return (
    <span className="rating" title={`Rated ${value} out of 5`}>
      <Icon name="star" size={12} filled /> {Number(value).toFixed(1)}
    </span>
  );
}

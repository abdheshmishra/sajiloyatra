import { useEffect, useState } from 'react';
import { api } from '../../api/client';
import CancelDialog from '../../components/CancelDialog';
import { EmptyState, ErrorBox, PageLoader, Spinner, StatusBadge } from '../../components/Feedback';
import Icon from '../../components/Icon';
import Modal from '../../components/Modal';
import TicketView from '../../components/TicketView';
import { useToast } from '../../context/ToastContext';
import { useApi } from '../../hooks/useApi';
import { formatDateShort, formatMoney, formatTime, formatTimestamp } from '../../utils/format';

// All tickets with search, filters and paging. Click a row to open the ticket,
// mark cash received, or cancel it for the customer.
export default function AdminBookings() {
  const toast = useToast();
  const [search, setSearch] = useState('');
  const [query, setQuery] = useState('');
  const [status, setStatus] = useState('');
  const [travelDate, setTravelDate] = useState('');
  const [page, setPage] = useState(1);
  const [openCode, setOpenCode] = useState(null);

  // Wait 300 ms after typing stops before searching (fewer API calls).
  useEffect(() => {
    const t = setTimeout(() => { setQuery(search); setPage(1); }, 300);
    return () => clearTimeout(t);
  }, [search]);

  const { data, loading, error, reload } = useApi(
    () => api.admin.bookings({ search: query, status, travelDate, page, pageSize: 20 }),
    [query, status, travelDate, page]);

  const pages = data ? Math.max(1, Math.ceil(data.total / data.pageSize)) : 1;

  return (
    <>
      <div className="page-head">
        <div>
          <h1>Bookings</h1>
          <p className="muted">{data ? `${data.total.toLocaleString('en-IN')} tickets` : ' '}</p>
        </div>
      </div>

      <div className="toolbar">
        <div className="input-icon grow">
          <Icon name="search" size={18} />
          <input placeholder="Search ticket code, name or phone" value={search} onChange={(e) => setSearch(e.target.value)} aria-label="Search bookings" />
        </div>
        <select value={status} onChange={(e) => { setStatus(e.target.value); setPage(1); }} aria-label="Status">
          <option value="">All statuses</option>
          <option>Confirmed</option>
          <option>Cancelled</option>
        </select>
        <input type="date" value={travelDate} onChange={(e) => { setTravelDate(e.target.value); setPage(1); }} aria-label="Travel date" />
        {(status || travelDate || search) && (
          <button className="btn btn-ghost" onClick={() => { setSearch(''); setStatus(''); setTravelDate(''); }}>Clear</button>
        )}
      </div>

      <ErrorBox error={error} onRetry={reload} />

      <div className="table-wrap card flush">
        <table className="table">
          <thead>
            <tr>
              <th>Ticket</th><th>Passenger</th><th>Journey</th><th>Seats</th>
              <th className="num">Amount</th><th>Status</th><th>Booked</th>
            </tr>
          </thead>
          <tbody>
            {loading && <tr><td colSpan={7}><PageLoader /></td></tr>}
            {!loading && data?.items.map((b) => (
              <tr key={b.id} className="clickable" tabIndex={0} onClick={() => setOpenCode(b.ticketCode)}
                onKeyDown={(e) => e.key === 'Enter' && setOpenCode(b.ticketCode)}>
                <td><strong className="mono">{b.ticketCode}</strong></td>
                <td>{b.contactName}<span className="sub">{b.contactPhone}</span></td>
                <td>{b.fromCity} → {b.toCity}<span className="sub">{formatDateShort(b.travelDate)} · {formatTime(b.departureTime)} · {b.busNumber}</span></td>
                <td>{b.seatLabels.join(', ')}</td>
                <td className="num">{formatMoney(b.totalAmount)}</td>
                <td><div className="badges"><StatusBadge status={b.status} />{b.status === 'Confirmed' && <StatusBadge status={b.paymentStatus} />}</div></td>
                <td className="small muted">{formatTimestamp(b.createdAt)}</td>
              </tr>
            ))}
          </tbody>
        </table>
        {!loading && data?.items.length === 0 && <EmptyState icon="ticket" title="No bookings found">Try a different search or filter.</EmptyState>}
      </div>

      {pages > 1 && (
        <div className="pager">
          <button className="btn btn-outline btn-sm" disabled={page <= 1} onClick={() => setPage(page - 1)}>
            <Icon name="chevron-left" size={16} /> Previous
          </button>
          <span>Page {page} of {pages}</span>
          <button className="btn btn-outline btn-sm" disabled={page >= pages} onClick={() => setPage(page + 1)}>
            Next <Icon name="chevron-right" size={16} />
          </button>
        </div>
      )}

      {openCode && (
        <BookingDetail code={openCode} onClose={() => setOpenCode(null)}
          onChanged={(msg) => { toast.success(msg); reload(); }} />
      )}
    </>
  );
}

function BookingDetail({ code, onClose, onChanged }) {
  const { data, loading, error, setData } = useApi(() => api.admin.booking(code), [code]);
  const [busy, setBusy] = useState(false);
  const [actionError, setActionError] = useState(null);
  const [cancelling, setCancelling] = useState(false);

  const markPaid = async () => {
    setBusy(true);
    setActionError(null);
    try {
      setData(await api.admin.markPaid(code));
      onChanged('Marked as paid.');
    } catch (err) {
      setActionError(err);
    } finally {
      setBusy(false);
    }
  };

  const cancel = async (reason) => {
    setData(await api.admin.cancelBooking(code, reason));
    setCancelling(false);
    onChanged('Booking cancelled.');
  };

  const footer = data?.status === 'Confirmed' && (
    <>
      <button className="btn btn-danger-outline" onClick={() => setCancelling(true)}>Cancel booking</button>
      {data.paymentStatus === 'Unpaid' && (
        <button className="btn btn-primary" onClick={markPaid} disabled={busy}>{busy && <Spinner />} Mark cash received</button>
      )}
    </>
  );

  return (
    <Modal title={`Booking ${code}`} onClose={onClose} size="lg" footer={footer}>
      {loading && <PageLoader />}
      <ErrorBox error={error || actionError} />
      {data && <TicketView booking={data} />}
      {cancelling && <CancelDialog ticketCode={code} onClose={() => setCancelling(false)} onConfirm={cancel} />}
    </Modal>
  );
}

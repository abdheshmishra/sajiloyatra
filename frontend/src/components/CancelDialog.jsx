import { useState } from 'react';
import { ErrorBox, Spinner } from './Feedback';
import Modal from './Modal';

const REASONS = ['Change of travel plan', 'Booked by mistake', 'Found another bus', 'Other'];

// "Are you sure?" dialog for cancelling a ticket, with a reason.
// `onConfirm(reason)` must return a promise; errors are shown inside the dialog.
export default function CancelDialog({ ticketCode, onClose, onConfirm }) {
  const [reason, setReason] = useState(REASONS[0]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);

  const confirm = async () => {
    setBusy(true);
    setError(null);
    try {
      await onConfirm(reason);
    } catch (err) {
      setError(err);
      setBusy(false);
    }
  };

  return (
    <Modal
      title="Cancel this ticket?"
      onClose={onClose}
      size="sm"
      footer={(
        <>
          <button className="btn btn-ghost" onClick={onClose}>Keep ticket</button>
          <button className="btn btn-danger" onClick={confirm} disabled={busy}>{busy && <Spinner />} Cancel ticket</button>
        </>
      )}
    >
      <p>Ticket <strong>{ticketCode}</strong> will be cancelled and the seats released. This can’t be undone.</p>
      <div className="field">
        <label htmlFor="cancel-reason">Reason</label>
        <select id="cancel-reason" value={reason} onChange={(e) => setReason(e.target.value)}>
          {REASONS.map((r) => <option key={r}>{r}</option>)}
        </select>
      </div>
      <ErrorBox error={error} />
    </Modal>
  );
}

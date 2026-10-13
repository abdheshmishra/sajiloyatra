import { useEffect, useState } from 'react';
import Icon from './Icon';

// Shows "09:42" counting down to `until` (a UTC timestamp) and calls onExpire at zero.
export default function Countdown({ until, onExpire }) {
  const end = new Date(until.endsWith('Z') ? until : `${until}Z`).getTime();
  const [left, setLeft] = useState(Math.max(0, end - Date.now()));

  useEffect(() => {
    const timer = setInterval(() => {
      const ms = Math.max(0, end - Date.now());
      setLeft(ms);
      if (ms === 0) {
        clearInterval(timer);
        onExpire?.();
      }
    }, 1000);
    return () => clearInterval(timer);
  }, [end, onExpire]);

  const mins = Math.floor(left / 60000);
  const secs = Math.floor((left % 60000) / 1000);
  const urgent = left < 2 * 60000;

  return (
    <div className={`countdown ${urgent ? 'urgent' : ''}`} role="timer" aria-live={urgent ? 'assertive' : 'off'}>
      <Icon name="clock" size={18} />
      <span>Seats held for <strong>{String(mins).padStart(2, '0')}:{String(secs).padStart(2, '0')}</strong></span>
    </div>
  );
}

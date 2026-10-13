import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { PageLoader } from './Feedback';

// Wrap a page with <ProtectedRoute> to require login, or <ProtectedRoute admin> for admins.
// Visitors who aren't logged in are sent to /login (/staff-login for admin pages) and
// brought back afterwards. A new customer who skipped entering their name is sent back
// to /login, which shows the "What should we call you?" step.
export default function ProtectedRoute({ children, admin = false }) {
  const { user, checking, isAdmin, needsName } = useAuth();
  const location = useLocation();
  const from = { from: location.pathname + location.search };

  if (checking) return <PageLoader />;
  if (!user) return <Navigate to={admin ? '/staff-login' : '/login'} replace state={from} />;
  if (admin && !isAdmin) return <Navigate to="/" replace />;
  if (needsName) return <Navigate to="/login" replace state={from} />;
  return children;
}

import { Navigate, Route, Routes } from 'react-router-dom';
import Layout from './components/Layout';
import ProtectedRoute from './components/ProtectedRoute';
import AdminBookings from './pages/admin/AdminBookings';
import AdminBuses from './pages/admin/AdminBuses';
import AdminCities from './pages/admin/AdminCities';
import AdminDashboard from './pages/admin/AdminDashboard';
import AdminLayout from './pages/admin/AdminLayout';
import AdminOperators from './pages/admin/AdminOperators';
import AdminRoutes from './pages/admin/AdminRoutes';
import AdminTrips from './pages/admin/AdminTrips';
import AdminUsers from './pages/admin/AdminUsers';
import { LoginPage, StaffLoginPage } from './pages/AuthPages';
import CheckoutPage from './pages/CheckoutPage';
import HomePage from './pages/HomePage';
import { AboutPage, ContactPage, HelpPage, NotFoundPage, PrivacyPage, TermsPage } from './pages/InfoPages';
import MyBookingsPage from './pages/MyBookingsPage';
import PrintTicketPage from './pages/PrintTicketPage';
import ProfilePage from './pages/ProfilePage';
import SearchPage from './pages/SearchPage';
import TicketPage from './pages/TicketPage';
import TripPage from './pages/TripPage';

// Every URL in the app and the page it shows.
export default function App() {
  return (
    <Routes>
      {/* Customer website: header + footer around every page */}
      <Route element={<Layout />}>
        <Route path="/" element={<HomePage />} />
        <Route path="/search" element={<SearchPage />} />
        <Route path="/trip/:id" element={<TripPage />} />
        <Route path="/print-ticket" element={<PrintTicketPage />} />
        <Route path="/login" element={<LoginPage />} />
        {/* No separate sign-up: the first OTP login creates the account. Old links still work. */}
        <Route path="/register" element={<Navigate to="/login" replace />} />
        <Route path="/staff-login" element={<StaffLoginPage />} />

        <Route path="/checkout/:code" element={<ProtectedRoute><CheckoutPage /></ProtectedRoute>} />
        <Route path="/ticket/:code" element={<ProtectedRoute><TicketPage /></ProtectedRoute>} />
        <Route path="/my-bookings" element={<ProtectedRoute><MyBookingsPage /></ProtectedRoute>} />
        <Route path="/profile" element={<ProtectedRoute><ProfilePage /></ProtectedRoute>} />

        <Route path="/about" element={<AboutPage />} />
        <Route path="/contact" element={<ContactPage />} />
        <Route path="/help" element={<HelpPage />} />
        <Route path="/terms" element={<TermsPage />} />
        <Route path="/privacy" element={<PrivacyPage />} />
        <Route path="*" element={<NotFoundPage />} />
      </Route>

      {/* Admin panel: its own layout with a sidebar, admins only */}
      <Route path="/admin" element={<ProtectedRoute admin><AdminLayout /></ProtectedRoute>}>
        <Route index element={<AdminDashboard />} />
        <Route path="bookings" element={<AdminBookings />} />
        <Route path="trips" element={<AdminTrips />} />
        <Route path="buses" element={<AdminBuses />} />
        <Route path="routes" element={<AdminRoutes />} />
        <Route path="operators" element={<AdminOperators />} />
        <Route path="cities" element={<AdminCities />} />
        <Route path="users" element={<AdminUsers />} />
      </Route>
    </Routes>
  );
}

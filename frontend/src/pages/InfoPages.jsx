import { Link } from 'react-router-dom';
import FaqList from '../components/FaqList';
import Icon from '../components/Icon';

// Simple content pages: About, Contact, Help, Terms, Privacy and 404.
// Replace the text with your company's real details before going live.

function InfoLayout({ title, intro, children }) {
  return (
    <div className="container page narrow info-page">
      <h1>{title}</h1>
      {intro && <p className="lead">{intro}</p>}
      {children}
    </div>
  );
}

export function AboutPage() {
  return (
    <InfoLayout title="About SajiloYatra" intro="SajiloYatra (सजिलो यात्रा, “easy journey”) makes bus travel in Nepal simple: search, choose a seat and get your ticket in a minute.">
      <h2>Our mission</h2>
      <p>Millions of Nepalis travel by bus every year, yet most tickets are still bought by queueing at a counter or calling around. We bring operators and travellers together online, with real seat maps and instant e-tickets.</p>
      <h2>What we offer</h2>
      <ul className="tick-list">
        <li>Day and night buses on major highways: Prithvi, East-West, Mahendra and more</li>
        <li>Deluxe, Tourist, AC, Sofa and Hiace services</li>
        <li>Live seat selection and choice of boarding point</li>
        <li>Easy online cancellation</li>
      </ul>
    </InfoLayout>
  );
}

export function ContactPage() {
  return (
    <InfoLayout title="Contact us" intro="We’re here to help from 6 AM to 10 PM, every day.">
      <div className="contact-grid">
        <a className="contact-card" href="tel:+97715970000"><Icon name="phone" size={24} /><strong>Call us</strong><span>01-5970000</span></a>
        <a className="contact-card" href="mailto:support@sajiloyatra.com"><Icon name="mail" size={24} /><strong>Email</strong><span>support@sajiloyatra.com</span></a>
        <div className="contact-card"><Icon name="pin" size={24} /><strong>Office</strong><span>New Baneshwor, Kathmandu, Nepal</span></div>
      </div>
      <p>For questions about a specific booking, please include your <strong>ticket code</strong>.</p>
    </InfoLayout>
  );
}

export function HelpPage() {
  return (
    <InfoLayout title="Help & FAQs" intro="Answers to the questions travellers ask most.">
      <FaqList />
      <p className="mt-3">Still need help? <Link to="/contact">Contact our support team</Link>.</p>
    </InfoLayout>
  );
}

export function TermsPage() {
  return (
    <InfoLayout title="Terms & conditions" intro="Please read these terms before booking.">
      <h2>1. Bookings</h2>
      <p>SajiloYatra is a booking platform. The journey itself is provided by the bus operator named on your ticket, who is responsible for the service, timing and safety.</p>
      <h2>2. Seat holds</h2>
      <p>Selected seats are held for 10 minutes while you complete your booking. If you don’t confirm in time, the seats are released.</p>
      <h2>3. Payment</h2>
      <p>Tickets are currently paid in cash at the operator’s counter or when boarding. Unpaid tickets may be released by the operator if not paid before departure.</p>
      <h2 id="cancellation">4. Cancellation policy</h2>
      <ul className="tick-list">
        <li>You can cancel online up to <strong>2 hours before departure</strong> from “My bookings”.</li>
        <li>Within 2 hours of departure, contact the operator directly.</li>
        <li>If you have already paid, refunds are handled by the operator according to their policy.</li>
        <li>If an operator cancels a trip, you will be informed and any payment refunded in full.</li>
      </ul>
      <h2>5. Travel</h2>
      <p>Reach your boarding point at least 15 minutes early and carry a valid photo ID. Luggage limits are set by each operator.</p>
    </InfoLayout>
  );
}

export function PrivacyPage() {
  return (
    <InfoLayout title="Privacy policy" intro="We collect only what we need to issue your ticket.">
      <h2>What we collect</h2>
      <p>Your name, mobile number, passenger names and, if you choose to give it, your email. You log in with a one-time code sent by SMS, so we never ask for a password. Login codes are stored only as secure one-way hashes and expire after 5 minutes.</p>
      <h2>How we use it</h2>
      <p>To issue tickets, share passenger lists with the bus operator for your trip, and contact you about your booking. We never sell your data.</p>
      <h2>Your choices</h2>
      <p>You can update your details on the Profile page, or contact us to delete your account.</p>
    </InfoLayout>
  );
}

export function NotFoundPage() {
  return (
    <div className="container section narrow center">
      <p className="big-404">404</p>
      <h1>This page took a wrong turn</h1>
      <p className="muted">The page you’re looking for doesn’t exist or has moved.</p>
      <Link to="/" className="btn btn-primary">Back to home</Link>
    </div>
  );
}

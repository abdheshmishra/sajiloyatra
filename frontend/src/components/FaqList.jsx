// Frequently asked questions, shown on the home page and the Help page.
// <details>/<summary> is a built-in HTML accordion: keyboard accessible with no JavaScript.

export const FAQS = [
  {
    q: 'How do I book a bus ticket on SajiloYatra?',
    a: 'Choose where you are leaving from, where you are going and your travel date, then press “Search buses”. Pick a bus, choose your seats and boarding point, enter passenger names and confirm. Your e-ticket is ready straight away.',
  },
  {
    q: 'How do I pay for my ticket?',
    a: 'Right now you pay in cash at the operator’s counter or when boarding. Online payment with eSewa and Khalti is coming soon.',
  },
  {
    q: 'Do I need to print my ticket?',
    a: 'No. Show the e-ticket on your phone, or tell the conductor your ticket code. You can also print it from “My bookings” or the “Print ticket” page.',
  },
  {
    q: 'Can I cancel my ticket?',
    a: 'Yes. Open “My bookings” and press “Cancel ticket” up to 2 hours before departure. After that, contact the bus operator directly.',
  },
  {
    q: 'How long are my selected seats held?',
    a: 'After you press “Continue”, your seats are held for 10 minutes while you enter passenger details. If you don’t finish in time they are released for other travellers.',
  },
  {
    q: 'I booked without logging in on this device. How do I find my ticket?',
    a: 'Go to “Print ticket” and enter your ticket code and the mobile number used for the booking.',
  },
];

export default function FaqList({ items = FAQS }) {
  return (
    <div className="faq-list">
      {items.map((f) => (
        <details key={f.q} className="faq-item">
          <summary>{f.q}</summary>
          <p>{f.a}</p>
        </details>
      ))}
    </div>
  );
}

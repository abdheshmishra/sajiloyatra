# SajiloYatra (सजिलो यात्रा)

**Online bus ticket booking for Nepal.** Search buses between cities, pick seats on a live
seat map, choose boarding and dropping points, and get an instant e-ticket. Includes a full
admin panel for operators, buses, routes, schedules and bookings.

Built with **ASP.NET Core 9 Web API**, **Entity Framework Core + PostgreSQL**, and **React 18 (Vite)**.

## Features

**Customers**
- Search by From / To / Date with quick "Today / Tomorrow" chips and a 7-day date strip
- Results with filters (departure time, bus type, price, operator, amenities) and sorting
- Live seat map (2x2 Deluxe/Tourist/AC, 2x1 Sofa, Hiace) with booked / held / selected states
- Boarding and dropping points with times
- 10-minute seat hold with countdown while entering passenger details
- Double booking is impossible: enforced by a partial unique index in PostgreSQL
- Instant e-ticket with ticket code, printable / save as PDF
- My bookings (upcoming, completed, cancelled), online cancellation up to 2 hours before departure
- Find and print a ticket without logging in (ticket code + mobile number)
- Log in with a Nepali mobile number + one-time SMS code (no password); admins use a separate staff login
- Responsive design for phones, tablets and desktops

**Admin**
- Dashboard: bookings and revenue today, this month, unpaid amount, 7-day revenue chart, recent bookings
- Bookings: search, filter, view ticket, mark cash received, cancel
- Trips: per-day list with occupancy and revenue, schedule a date range, change fare/time, stop sales
- Buses (seat layout generated from bus type), routes with stops, operators, cities, customers

**Security**
- JWT authentication, role-based admin access, PBKDF2 password hashing
- Every booking query is scoped to its owner; other users get 404
- Rate limiting on login, OTP and ticket lookup; per-number OTP limits (1 code per minute, 5 per hour, 5 wrong tries)
- Secrets kept in user-secrets / environment variables, never in the repository

## Run it locally

Requirements: .NET SDK 9, Node.js 18+, PostgreSQL 14+.

```powershell
# 1. API (first time: set your secrets)
cd backend\SajiloYatra.Api
dotnet user-secrets set "ConnectionStrings:DefaultConnection" "Host=localhost;Port=5432;Database=sajiloyatra;Username=postgres;Password=YOUR_PASSWORD"
dotnet user-secrets set "Jwt:Key" "any-random-text-of-at-least-32-characters"
dotnet watch run          # http://localhost:5090/swagger; creates the DB and demo data

# 2. Web app (second terminal)
cd frontend
npm install
npm run dev               # http://localhost:5173
```

Demo logins (development only):
- Customer: `/login` with mobile `9800000002`. No real SMS is sent in development: the code is
  shown on the login page and printed in the API terminal.
- Admin: `/staff-login` with `admin@sajiloyatra.com / Admin@12345`.

## Documentation

- [docs/PHASES.md](docs/PHASES.md): roadmap and progress
- [docs/phase-01-complete-app.md](docs/phase-01-complete-app.md): how the whole app works, file by file
- [docs/phase-01b-mobile-otp-login.md](docs/phase-01b-mobile-otp-login.md): mobile number + OTP login, shorter checkout

## Hosting (free demo)

The app runs as one Docker container on Render (website + API) with a Neon PostgreSQL database.
Step-by-step: [docs/hosting-guide.md](docs/hosting-guide.md).

# SajiloYatra: roadmap and progress tracker

**SajiloYatra** (सजिलो यात्रा, "easy journey") is an online bus ticket booking web app for Nepal.

## Progress tracker

| Phase | What                                                                                     | Status   | Doc |
|-------|------------------------------------------------------------------------------------------|----------|-----|
| 1     | Complete app without online payment: search, filters, seat map, holds, booking, e-ticket, my bookings, cancel, print ticket, accounts, full admin panel | ✅ Done  | [phase-01-complete-app.md](phase-01-complete-app.md) |
| 1b    | Mobile number + OTP login (Nepali numbers only), staff login for admins, checkout asks only passenger names + optional email | ✅ Done  | [phase-01b-mobile-otp-login.md](phase-01b-mobile-otp-login.md) |
| 2     | Online payment: eSewa and Khalti (sandbox first), payment status, refunds                 | ⏳ Next  | |
| 3     | Notifications: real SMS gateway (Sparrow/Aakash) for OTP + SMS e-ticket, email, reminders | ⬜       | |
| 4     | Quality: automated tests (xUnit + Vitest), logging, error monitoring                      | ⬜       | |
| 5     | Go live: Docker, GitHub Actions CI/CD, hosting (API + PostgreSQL + frontend), domain, HTTPS. **Free demo hosting done** (Render + Neon); paid hosting, CI tests and domain still to do | 🟡 Part | [hosting-guide.md](hosting-guide.md) |
| 6     | Growth: operator login portal, offers/coupon codes, reviews & ratings, Nepali (BS) dates, Nepali language | ⬜ | |

## Daily log

| Date       | Work done |
|------------|-----------|
| 2026-10-06 | Started over. Built Phase 1 complete: 10-table database with demo data, 30+ API endpoints, 20+ React pages, admin panel. API flow test: 27/27 checks passed. Visual check of home, search, seat, checkout, ticket, admin pages. |
| 2026-10-06 | Added `scripts/01_create_tables.sql` (from EF migrations) and `scripts/02_insert_data.sql` (pg_dump of demo data) to move the database to another PC. Tested on a throwaway DB: all row counts match. |
| 2026-10-12 | Phase 1b: customers log in with Nepali mobile + OTP (dev mode prints the SMS; real gateway later), admins keep email + password at `/staff-login`, checkout needs only passenger names + optional email. Migration `MobileOtpLogin`. |
| 2026-10-12 | Re-exported the database: `scripts/00_full_database.sql` (all tables + data in one file), refreshed `01`/`02`, removed `03`. Test accounts left over from automated testing were removed from the export. Tested on a fresh database: all row counts match. |
| 2026-10-13 | Free demo hosting prepared: `Dockerfile` (React + API in one container), `render.yaml` (Render, free, Singapore), Neon Postgres, `DemoMode` setting (demo data + OTP on screen), real visitor IP behind proxy, Neon URL support, password removed from appsettings. Tested in Production mode on an empty DB. Git repo initialised. Guide: [hosting-guide.md](hosting-guide.md). |
| 2026-10-13 | **Demo is live** on Render (free, Singapore) with Neon Postgres. Note: `sajiloyatra.onrender.com` belongs to another Render user, so our service got an address with extra letters; the real address is shown on the Render service page. |

## Ports and logins

| What  | Value |
|-------|-------|
| API   | http://localhost:5090 (Swagger: `/swagger`) |
| Web   | http://localhost:5173 |
| Customer demo | mobile 9800000002 + OTP (shown on screen / in API terminal in development) |
| Admin demo    | /staff-login: admin@sajiloyatra.com / Admin@12345 |

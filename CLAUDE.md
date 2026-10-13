# CLAUDE.md: SajiloYatra (सजिलो यात्रा)

Online bus ticket booking web app for Nepal, modelled on the flow of gomygo.com
(gomygo.com itself could not be opened from the owner's office network).
The owner is a **beginner** with ASP.NET Core and React and is building this phase by phase
with an AI assistant for commercial use. Explain every change in simple English, file by file.

**Before doing anything, read `docs/PHASES.md`** (progress tracker + daily log) and the
explanation doc of the latest phase in `docs/`.

## Stack
- `backend/SajiloYatra.Api`: ASP.NET Core 9 Web API (controllers), EF Core 9, Npgsql, PostgreSQL 18,
  JWT bearer auth, Swagger, built-in rate limiter. Runs on http://localhost:5090.
- `frontend/`: React 18 + Vite 5 + React Router 6, plain CSS (no UI library). Runs on :5173 and proxies `/api` to :5090.
- Machine: .NET SDKs 5/6/9 only (no .NET 8), Node 24, PostgreSQL 18 at `C:\Program Files\PostgreSQL\18`.
- Office network: npm registry SSL is intercepted; `npm ci --offline` with the committed package-lock works
  (versions match the owner's other project's cache). NuGet works. PowerShell is blocked by group policy; use bash.
- Secrets (DB password, JWT key) are in **user-secrets**, never in files.
- Hosting (free demo, see `docs/hosting-guide.md`): root `Dockerfile` builds React into the API's `wwwroot`
  → ONE Render web service (`render.yaml`, free, Singapore) + Neon Postgres. Env vars: `ConnectionStrings__DefaultConnection`
  (Neon `postgresql://` URL, converted by `Helpers/DatabaseUrl`), `Jwt__Key`, `DemoMode=true` (seed + OTP on screen).
  App migrates on every start; listens on `PORT`; forwarded headers give real client IP for the rate limiter.
  Git repo `main` → GitHub `11616633/sajiloyatra` (private); every push auto-deploys.

## Login
Customers: `/login` → Nepali mobile (`Helpers/NepalPhone`, 96/97/98 + 8 digits) → `POST /api/auth/otp/send` →
6-digit code → `POST /api/auth/otp/verify` (first login creates the account, then asks for a name). No passwords.
`OtpService` limits: 1 code/60 s, 5/hour per number, 5 wrong tries, 5-min expiry, only HMAC hash stored.
SMS goes through `ISmsSender`; currently `DevSmsSender` (prints to terminal, `devCode` returned in Development only).
Admins: `/staff-login` email + password (`POST /api/auth/staff-login`); admin numbers can't use OTP.

## Booking flow
Search (From/To/Date) → results with filters → `/trip/:id` seat map + boarding/dropping →
`POST /api/bookings` creates a **Pending hold (10 min)** → `/checkout/:code` passenger names + optional email
(contact name/phone always come from the account, never from the form) →
`POST /api/bookings/{code}/confirm` → **Confirmed, PaymentStatus Unpaid (pay at counter)** → `/ticket/:code`.
Admin marks cash received (`mark-paid`). Online payment (eSewa/Khalti) is the next phase and plugs into `Confirm`.

## Rules
- Controllers: primary constructors, thin, DTO records out (never entities), async EF, `.Select` projections.
- Errors: `Problem(statusCode:, title:)` → ProblemDetails; frontend `readError()` relies on it.
- Booking data is always filtered by the current user (`User.GetUserId()`); not-owned → 404.
- Never weaken the partial unique index on `BookingSeats (TripId, SeatId) WHERE IsActive` (prevents double booking).
- Money is `decimal` / `numeric(10,2)`. Trip date/time are Nepal local (`DateOnly`/`TimeOnly`); use `Helpers/NepalTime`.
  Timestamps (`CreatedAt`, `HoldExpiresAt`) are UTC.
- Frontend: all HTTP in `src/api/client.js`; data loading via `hooks/useApi`; styles in `src/styles/*.css` using tokens in `base.css`.
- No new NuGet/npm packages without explaining why and asking.
- After backend changes `dotnet build`; after frontend changes `npm run build`. New migration after model changes.
- At the end of each phase: write `docs/phase-XX-*.md`, update tracker + daily log in `docs/PHASES.md`.
- Demo data uses fictional operator names.

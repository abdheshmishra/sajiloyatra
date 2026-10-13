# Phase 1: The complete app (without online payment)

This document explains **how SajiloYatra works and what every file does**. Read it top to
bottom once; later, use it as a map when you want to change something.

---

## 1. The big picture

```
 Browser (React app, :5173)                       ASP.NET Core Web API (:5090)            PostgreSQL
 ┌──────────────────────────┐   HTTP + JSON      ┌───────────────────────────┐   SQL    ┌────────────┐
 │ pages/  components/      │ ─────────────────► │ Controllers → EF Core     │ ───────► │ sajiloyatra│
 │ api/client.js (fetch)    │ ◄───────────────── │ DTOs (JSON shapes)        │ ◄─────── │  database  │
 └──────────────────────────┘   JWT in header    └───────────────────────────┘          └────────────┘
```

- **React** draws the screens. It never talks to the database. It calls the API.
- **The API** checks who you are (JWT), applies the business rules (seat holds, cancellation
  window, ownership), and reads/writes the database through **Entity Framework Core**.
- **PostgreSQL** stores everything. It also enforces the most important rule itself:
  *a seat can't be sold twice*.

### Key terms

| Term | Meaning |
|------|---------|
| **Web API** | A program that answers HTTP requests with JSON instead of HTML pages. |
| **MVC** | Model–View–Controller. Here: **Models** = C# classes for tables, **Controllers** = classes that handle URLs, **View** = React. |
| **Controller / action** | A class (`TripsController`) and its methods (`Search`), each mapped to a URL. |
| **Entity / Model** | A C# class that becomes a table (`Trip` → `Trips`). |
| **EF Core** | Translates C# LINQ (`db.Trips.Where(...)`) into SQL. |
| **DbContext** | The EF class that lists all tables and their rules (`AppDbContext`). |
| **Migration** | A generated C# file that creates/changes tables. Version control for the database. |
| **DTO** | Data Transfer Object: the exact JSON shape sent or received. Keeps entities private. |
| **Dependency Injection** | ASP.NET Core creates objects for you; a controller asks for `AppDbContext` in its constructor and gets one. |
| **JWT** | JSON Web Token: a signed text that proves "I am user 5, role Customer". Sent as `Authorization: Bearer …`. |
| **Component** (React) | A function that returns UI (`<TripCard />`). |
| **State / hook** (React) | `useState` remembers values between renders; `useEffect` runs code after rendering (e.g. load data). |
| **Context** (React) | Shares data (logged-in user, toasts) with all components. |

---

## 2. The booking flow, step by step

| # | What the customer does | React page | API call | What the API does |
|---|------------------------|------------|----------|-------------------|
| 1 | Chooses From, To, Date, presses **Search buses** | `HomePage` → `SearchForm` | — | — |
| 2 | Sees the bus list, filters & sorts | `SearchPage` | `GET /api/trips/search` | Returns all active trips for that route + date, with seats left |
| 3 | Clicks **View seats** | `TripPage` | `GET /api/trips/{id}` | Releases expired holds, returns seat map + boarding/dropping points |
| 4 | Picks seats + stops, presses **Continue** (logs in if needed) | `TripPage` | `POST /api/bookings` | Creates a **Pending** booking that **holds** the seats for 10 minutes |
| 5 | Enters passenger names + contact, accepts terms, presses **Confirm booking** | `CheckoutPage` | `POST /api/bookings/{code}/confirm` | Checks the hold hasn't expired, saves names, sets **Confirmed** + **Unpaid** |
| 6 | Sees and prints the e-ticket | `TicketPage` | `GET /api/bookings/{code}` | Returns the full ticket |
| 7 | Later: views or cancels | `MyBookingsPage`, `TicketPage` | `GET /api/bookings/mine`, `POST …/cancel` | Cancel allowed up to 2 hours before departure; seats go back on sale |
| 8 | Pays cash at the counter | Admin → Bookings | `POST /api/admin/bookings/{code}/mark-paid` | Sets **Paid** |

**Why the 10-minute hold?** Without it, two people could pick the same seat and both type
their details, and one would fail at the end. Holding the seats when "Continue" is pressed
means the person filling in the form is guaranteed the seat. Unfinished holds are released by
a background job every minute (`HoldCleanupWorker`).

**How double booking is prevented:** the `BookingSeats` table has a *partial unique index* on
`(TripId, SeatId) WHERE IsActive = TRUE`. If two requests try to hold the same seat at the same
millisecond, PostgreSQL accepts the first and rejects the second; the API turns that into a
friendly 409 message: *"Sorry, one or more of these seats were just taken…"*.

**Where online payment will go (Phase 2):** step 5. Instead of confirming directly, the
checkout will send the customer to eSewa/Khalti; on success the API sets `Confirmed` + `Paid`.

---

## 3. Database design

```
City ──< BusRoute >── City             a route goes FROM one city TO another
            │
            ├──< RouteStop              boarding points + dropping points (with minutes from start)
            │
BusOperator ──< Bus ──< Seat            a company owns buses; a bus has seats (Row, Column, Label)
                 │
                 └──< Trip >── BusRoute     one departure: bus + route + date + time + fare
                        │
User ──< Booking >──────┘               a booking = one ticket for one trip
            │
            └──< BookingSeat >── Seat   each seat in the ticket + passenger name + fare
```

| Table | Important columns | Notes |
|-------|-------------------|-------|
| Cities | Name (unique), NameNepali, Province | |
| Operators | Name (unique), Phone, Email, Rating, IsActive | Inactive operators are hidden from search |
| Buses | BusNumber (unique), Type, Amenities (`text[]`), IsActive | Type decides the seat layout; can't change later |
| Seats | BusId, Label, Row, Column | Unique (BusId, Label) |
| Routes | FromCityId, ToCityId (unique pair), DistanceKm, DurationMinutes, IsPopular | |
| RouteStops | RouteId, Name, Type (Boarding/Dropping), MinutesFromStart | |
| Trips | BusId, RouteId, TravelDate, DepartureTime, Fare, IsActive | Index (RouteId, TravelDate) makes search fast |
| Users | FullName, Email (unique, lowercase), Phone, PasswordHash, Role | |
| Bookings | TicketCode (unique), Status, PaymentStatus, TotalAmount, HoldExpiresAt, contact fields | |
| BookingSeats | BookingId, TripId, SeatId, PassengerName, Fare, IsActive | **Partial unique index** (see above) |

Rules worth remembering:
- **Money** is `decimal` / `numeric(10,2)`, never float.
- **Trip date/time** is Nepal local time (`DateOnly` + `TimeOnly`) because that's what's on the ticket.
  **Timestamps** like `CreatedAt` are UTC. `Helpers/NepalTime.cs` converts between them (Nepal = UTC+5:45).
- **Deleting** is restricted when history depends on it (a bus with trips, a route with trips,
  a trip with bookings). The admin panel suggests "mark inactive / stop sales" instead.

---

## 4. Backend files (`backend/SajiloYatra.Api`)

### Project & configuration

| File | What it does |
|------|--------------|
| `SajiloYatra.Api.csproj` | .NET 9 project; packages: **Npgsql EF Core** (PostgreSQL), **EF Core Design** (migrations), **JwtBearer** (login tokens), **Swashbuckle** (Swagger). `UserSecretsId` links it to your secret store. |
| `appsettings.json` | Non-secret settings: JWT issuer/audience/expiry, allowed CORS origin, log levels. The password and JWT key are placeholders. Real values are in **user-secrets**. |
| `Properties/launchSettings.json` | Runs on `http://localhost:5090`, opens Swagger. |
| `SajiloYatra.Api.http` | Clickable sample requests (VS / VS Code REST Client). |
| `Program.cs` | Start-up. Registers: database, JWT settings + `TokenService`, password hasher, JWT authentication, rate limiter ("auth" policy: 10 requests/minute/IP), controllers with enum-as-string JSON, ProblemDetails, the hold-cleanup background job, Swagger (with an **Authorize** button), CORS. Then the pipeline: Swagger + auto-migrate + seed (Development only) → status pages → CORS → authentication → authorization → rate limiter → controllers. |

### Models (`Models/`): the database tables
`Enums.cs` (BusType, StopType, BookingStatus, PaymentStatus, UserRole), `City`, `BusOperator`, `Bus`,
`Seat`, `BusRoute`, `RouteStop`, `Trip`, `User`, `Booking`, `BookingSeat`. Each file has comments on every column.

### Data (`Data/`)

| File | What it does |
|------|--------------|
| `AppDbContext.cs` | Lists the tables (`DbSet`s). `ConfigureConventions`: all enums stored as text, all decimals as `numeric(10,2)`. `OnModelCreating`: max lengths, unique indexes, delete rules, and the **partial unique index** on BookingSeats. |
| `SeatLayouts.cs` | Generates seats for a bus type on a 5-column grid (`0 1 aisle 3 4`). Deluxe/Tourist/AC: 41 seats (A1…, B1…, back row C1–C5). Sofa: 30 seats (2+1). Hiace: 14 seats. |
| `DbSeeder.cs` | Fills an empty database: 11 cities with real boarding points, 6 fictional operators, 24 routes, 112 buses, trips from 7 days ago to 30 days ahead, an admin, a demo customer, 30 sample customers and random bookings. On every start it **tops up** trips so there are always 30 days of departures. |

### Helpers, extensions, services

| File | What it does |
|------|--------------|
| `Helpers/NepalTime.cs` | "Now/today in Nepal" from UTC; converts a trip's date+time to UTC; adds minutes for arrival/stop times. |
| `Helpers/TicketCode.cs` | Creates codes like `SY7K2M9QXA` with a secure random generator and no look-alike characters (0/O, 1/I). |
| `Extensions/ClaimsPrincipalExtensions.cs` | `User.GetUserId()` reads the id from the JWT; `User.IsAdmin()`. |
| `Services/JwtSettings.cs` | The `Jwt` settings section as a class. |
| `Services/TokenService.cs` | Builds and signs the JWT (claims: `sub` = user id, email, name, role). |
| `Services/SeatHoldService.cs` | `ReleaseExpiredAsync`: marks expired holds as Expired and frees their seats (two fast SQL `UPDATE`s). `HoldCleanupWorker`: background job that runs it every minute. |
| `Services/BookingMapper.cs` | Shared booking rules (`CancelCutoff` = 2 hours, `CanCancel`), `WithDetails()` (which related data to load), `ToDto()` (entity → ticket JSON). |

### DTOs (`DTOs/`): JSON shapes
`AuthDtos.cs` (register/login/profile/password + `UserDto`, `AuthResponse`), `CatalogDtos.cs`
(cities, popular routes, operators, site stats), `TripDtos.cs` (search result, seat, stop, trip detail),
`BookingDtos.cs` (hold, confirm, cancel requests; ticket and list responses), `AdminDtos.cs`
(everything the admin panel sends and receives). **Request DTOs** carry validation attributes such as
`[Required]` and `[RegularExpression(@"^9[78]\d{8}$")]` for Nepali mobile numbers. `[ApiController]`
returns a 400 with the messages automatically if validation fails.

### Controllers (`Controllers/`): the endpoints

| Controller | Endpoints | Who |
|-----------|-----------|-----|
| `AuthController` | `POST /api/auth/register`, `POST /api/auth/login`, `GET /api/auth/me`, `PUT /api/auth/profile`, `PUT /api/auth/password` | Public / logged in |
| `CatalogController` | `GET /api/cities`, `GET /api/routes/popular`, `GET /api/operators`, `GET /api/stats` | Public |
| `TripsController` | `GET /api/trips/search?fromCityId&toCityId&date`, `GET /api/trips/{id}` | Public |
| `BookingsController` | `POST /api/bookings` (hold), `POST /{code}/confirm`, `POST /{code}/release`, `GET /mine`, `GET /{code}`, `POST /{code}/cancel`, `GET /lookup?code&phone` (public) | Logged in (own bookings only) |
| `Admin/AdminDashboardController` | `GET /api/admin/dashboard` | Admin |
| `Admin/AdminBookingsController` | `GET /api/admin/bookings` (search, status, date, paging), `GET /{code}`, `POST /{code}/mark-paid`, `POST /{code}/cancel` | Admin |
| `Admin/AdminTripsController` | `GET /api/admin/trips?date&routeId`, `POST /schedule`, `PUT /{id}`, `DELETE /{id}` | Admin |
| `Admin/AdminBusesController` | CRUD `/api/admin/buses` | Admin |
| `Admin/AdminRoutesController` | CRUD `/api/admin/routes` (with stops) | Admin |
| `Admin/AdminOperatorsController` | CRUD `/api/admin/operators` | Admin |
| `Admin/AdminCitiesController` | `POST/PUT/DELETE /api/admin/cities` | Admin |
| `Admin/AdminUsersController` | `GET /api/admin/users` (search, paging) | Admin |

Status codes used: `200` OK, `201` created, `204` deleted/no content, `400` invalid input,
`401` not logged in / wrong password, `403` not an admin, `404` not found **or not yours**,
`409` conflict (seat taken, duplicate name, in use), `429` too many attempts.

### Migrations (`Migrations/`)
`InitialCreate` was generated by `dotnet ef migrations add InitialCreate`. Don't edit it. After
changing a model, run `dotnet ef migrations add <DescriptiveName>`.

---

## 5. Frontend files (`frontend/`)

| File | What it does |
|------|--------------|
| `package.json` / `package-lock.json` | Packages: react, react-dom, react-router-dom, vite, @vitejs/plugin-react. Nothing else. |
| `vite.config.js` | Dev server on :5173; **proxy** sends `/api/...` to the API on :5090. |
| `index.html` | The single HTML page; loads the Mukta (Latin + Devanagari) and Poppins fonts. |
| `public/favicon.svg` | Browser tab icon. |
| `src/main.jsx` | Starts React; wraps the app in Router, ToastProvider, AuthProvider; imports the CSS files. |
| `src/App.jsx` | **All URLs → pages.** Customer pages inside `Layout` (header+footer); `/admin/*` inside `AdminLayout`; `ProtectedRoute` guards login/admin pages. |

### `src/api`, `src/context`, `src/hooks`, `src/utils`

| File | What it does |
|------|--------------|
| `api/client.js` | **The only place that calls `fetch`.** Adds the JWT, converts errors (ProblemDetails) into readable messages, logs out on 401, and exposes one function per endpoint: `api.searchTrips(...)`, `api.admin.buses()`… |
| `context/AuthContext.jsx` | Logged-in user, `login`, `register`, `logout`. On page load it checks a saved token with `/api/auth/me`. |
| `context/ToastContext.jsx` | Small pop-up messages: `toast.success('Saved')`. |
| `hooks/useApi.js` | `const { data, loading, error, reload } = useApi(() => api.x(), [deps])`: loading + error handling in one line. |
| `utils/format.js` | `formatMoney` (Rs. 1,25,000), `formatTime` (6:30 AM), `formatDate`, `formatDuration` (7h 30m), Nepal `todayISO`, `addDaysISO`, `dayLabel` (Today/Tomorrow), departure-time slots. |

### Components (`src/components`): reusable pieces

| File | What it does |
|------|--------------|
| `Icon.jsx` | 50+ inline SVG icons by name; `amenityIcon('WiFi')`. |
| `Logo.jsx` | Brand mark + "SajiloYatra" wordmark. |
| `Header.jsx` / `Footer.jsx` / `Layout.jsx` | Site frame; mobile menu; user dropdown (My bookings, Profile, Admin panel, Log out). |
| `SearchForm.jsx` | From/To/Date with swap button, quick date chips and validation; caches the city list. |
| `CitySelect.jsx` | Searchable, keyboard-friendly city picker (shows Nepali names). |
| `TripCard.jsx` | One bus in results: operator, rating, type, times (+1 for next-day arrival), fare, seats left, amenities, stops. |
| `FilterPanel.jsx` | Departure-time tiles, bus types, max price slider, operators, amenities, each with counts. |
| `SeatMap.jsx` | Draws the bus from above with driver, door, aisle and clickable seats; legend. |
| `Countdown.jsx` | "Seats held for 09:42"; turns red in the last 2 minutes. |
| `TicketView.jsx` | The e-ticket layout (also used for printing and in the admin panel). |
| `CancelDialog.jsx` | "Cancel this ticket?" with reason. |
| `Modal.jsx` | Accessible dialog (Escape/backdrop closes, focus moves inside). |
| `Feedback.jsx` | `Spinner`, `PageLoader`, `ErrorBox`, `EmptyState`, `StatusBadge`, `Rating`. |
| `FaqList.jsx` | FAQ accordion (home + help page). |
| `ProtectedRoute.jsx` | Redirects to login (and back afterwards) or blocks non-admins. |

### Pages (`src/pages`)

| File | URL | What it shows |
|------|-----|---------------|
| `HomePage.jsx` | `/` | Hero + search, trust numbers, popular routes, 4 steps, why us, operators, "already booked?" band, FAQ |
| `SearchPage.jsx` | `/search?from&to&date` | Summary bar + modify, 7-day date strip, filters (drawer on phones), sorting, bus cards, empty states |
| `TripPage.jsx` | `/trip/:id` | Seat map, boarding/dropping points, summary; keeps your selection while you log in; sticky button on phones |
| `CheckoutPage.jsx` | `/checkout/:code` | Progress steps, countdown, passenger names, contact, payment (pay at counter; online "coming soon"), terms |
| `TicketPage.jsx` | `/ticket/:code` | Success banner, e-ticket, print, cancel, "book return trip" |
| `MyBookingsPage.jsx` | `/my-bookings` | Upcoming / Completed / Cancelled tabs |
| `ProfilePage.jsx` | `/profile` | Edit name/phone; change password |
| `PrintTicketPage.jsx` | `/print-ticket` | Find a ticket by code + phone (no login) |
| `AuthPages.jsx` | `/login`, `/register` | Two-column auth screens; demo logins shown only in development |
| `InfoPages.jsx` | `/about`, `/contact`, `/help`, `/terms`, `/privacy`, 404 | Content pages incl. cancellation policy |
| `admin/AdminLayout.jsx` | `/admin/*` | Dark sidebar + top bar |
| `admin/AdminDashboard.jsx` | `/admin` | KPI tiles, 7-day revenue chart (hover for numbers), recent bookings |
| `admin/AdminBookings.jsx` | `/admin/bookings` | Search/filter/paging; ticket modal with **Mark cash received** and **Cancel** |
| `admin/AdminTrips.jsx` | `/admin/trips` | Day view with occupancy bars + revenue; edit trip; **Schedule trips** for a date range |
| `admin/AdminBuses.jsx`, `AdminRoutes.jsx`, `AdminOperators.jsx`, `AdminCities.jsx`, `AdminUsers.jsx` | | Management screens |

### Styles (`src/styles`)
`base.css` (colour tokens from the Nepali flag, crimson `--brand` + deep blue `--navy`; buttons,
forms, cards, badges, tables, modal, toasts), `layout.css` (header/footer), `home.css`, `search.css`,
`booking.css` (seat map, checkout, ticket), `account.css`, `admin.css`, `print.css` (only the ticket
is printed). Every file has a mobile section (`@media (max-width: …)`).

---

## 6. How to run

```powershell
# Terminal 1: API (secrets were already set on this PC)
cd D:\BusTicketBookingApp\backend\SajiloYatra.Api
dotnet watch run

# Terminal 2: web app
cd D:\BusTicketBookingApp\frontend
npm run dev
```
Open http://localhost:5173. Swagger: http://localhost:5090/swagger.

| Login | Email | Password |
|-------|-------|----------|
| Customer | demo@sajiloyatra.com | Demo@12345 |
| Admin | admin@sajiloyatra.com | Admin@12345 |

**Start with fresh demo data:** stop the API, run `dotnet ef database drop -f`, start the API again.

**On a new PC:** set the two secrets first (see README), then `npm install` in `frontend`.

---

## 7. Try these yourself

1. Search Kathmandu → Pokhara for tomorrow. Filter **Morning**, sort **Cheapest**.
2. Open a bus, select 2 seats, press Continue. Log in as the demo customer and confirm.
3. In a second browser (or private window), open the same bus: your seats show as **Booked**.
4. Cancel the ticket in My bookings; the seats become available again.
5. Log in as admin, find the booking in **Bookings**, try **Mark cash received**.
6. In **Trips & schedule**, change a fare or stop sales and see the result in search.
7. Print a ticket from **Print ticket** using its code and mobile number.

# Database scripts

| File | What it does |
|------|--------------|
| `00_full_database.sql` | **Everything in one file**: all tables + all data. Easiest: paste it into pgAdmin and run it. |
| `01_create_tables.sql` | Only the tables, indexes and foreign keys (12 tables, including `OtpCodes` and `__EFMigrationsHistory`). Generated from the EF Core migrations `InitialCreate` + `MobileOtpLogin`. |
| `02_insert_data.sql` | Only the data: cities, operators, routes, buses, seats, trips, users, bookings. Resets the ID counters. |

Use **either** `00` **or** `01` then `02`. Not both.
Last exported: 2026-10-12 (after the mobile + OTP login change).

## Set up on a new PC

1. Install PostgreSQL (14 or newer) and create an empty database called `sajiloyatra`
   (pgAdmin: right-click **Databases > Create > Database**).
2. In pgAdmin, right-click the `sajiloyatra` database > **Query Tool**, open or paste
   `00_full_database.sql`, and press **F5**. Or with psql:
   ```bash
   psql -h localhost -U postgres -d sajiloyatra -f 00_full_database.sql
   ```
3. Set the API secrets on the new PC (from `backend/SajiloYatra.Api`):
   ```bash
   dotnet user-secrets set "ConnectionStrings:DefaultConnection" "Host=localhost;Port=5432;Database=sajiloyatra;Username=postgres;Password=YOUR_PASSWORD"
   dotnet user-secrets set "Jwt:Key" "any-random-text-of-at-least-32-characters"
   ```

Demo logins: customer `/login` with mobile `9800000002` (the code is shown on screen in development);
admin `/staff-login` with `admin@sajiloyatra.com / Admin@12345`.

Note: the scripts are optional. If you skip them, `dotnet run` (Development) creates the tables and
fresh demo data automatically. If you run them, the app sees the data already exists and does not add duplicates.
The scripts also record which migrations have run, so the app won't try to create the tables again.

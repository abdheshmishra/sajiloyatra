# Phase 1b: Mobile number + OTP login, shorter checkout

Before this change customers registered with name, email, phone and password, and typed
their contact details again at every checkout. Now:

- **Customers log in with their Nepali mobile number and a one-time code (OTP) sent by SMS.**
  There is no password and no separate "sign up": the first login with a new number creates
  the account and then asks for the person's name.
- **Only Nepali mobile numbers are accepted** (10 digits starting with 96, 97 or 98).
- **Checkout asks only for passenger names**, plus an optional email for the e-ticket.
  The contact name and mobile number come from the logged-in account automatically.
- **Admins (staff) still log in with email + password** on a separate page, `/staff-login`.
  That way the admin panel keeps working even if the SMS service is down.

---

## 1. The new login flow

```
 /login                         API                                     Database
 ──────                         ───                                     ────────
 1. Type mobile number  ──►  POST /api/auth/otp/send { phone }
                              - clean the number ("+977 984-..." → "984...")
                              - reject if not Nepali (400) or a staff number (403)
                              - limits: 1 code / 60 s, 5 codes / hour per number
                              - make 6 random digits, save ONLY a hash     ──► OtpCodes row
                              - "send" the SMS (development: print it in the API terminal)
 2. Type the 6-digit code ──►  POST /api/auth/otp/verify { phone, code }
                              - newest unused, unexpired code for that number?
                              - wrong → FailedAttempts + 1 ("4 attempts left"); 5 wrong = code dead
                              - right → mark used, find the user by phone,
                                or CREATE a new customer                   ──► Users row
                              - return JWT token + IsNewUser
 3. (new users only) "What should we call you?" → name + optional email
                         ──►  PUT /api/auth/profile
```

**Why a hash and not the code?** Like a password: if someone ever gets a copy of the database,
they still can't read anyone's code. The hash is an HMAC made with the server's secret key
(the JWT key from user-secrets), so it can't be reversed by trying all 1,000,000 codes either.

**Why these limits?** Each SMS costs money, and a 6-digit code could be guessed if unlimited
tries were allowed. Three layers protect against that:

| Limit | Where |
|-------|-------|
| 10 login/OTP requests per minute per IP address | `Program.cs` rate limiter ("auth" policy) |
| 1 new code per 60 s, 5 per hour, per mobile number | `OtpService.SendAsync` |
| 5 wrong guesses per code, code expires after 5 minutes, works once | `OtpService.VerifyAsync` |

### Development mode (no real SMS yet)

There is no SMS gateway account yet, so `DevSmsSender` does **not** send anything. It prints the
message in the API terminal:

```
warn: SajiloYatra.Api.Services.DevSmsSender[0]
      DEV SMS (not really sent) to 9800000002: 482913 is your SajiloYatra login code...
```

While `ASPNETCORE_ENVIRONMENT=Development`, the API also returns the code in the `devCode` field,
and the login page shows it in a dashed "Development mode" box with a **Use this code** button.
In production `devCode` is always `null`.

### Adding a real SMS gateway later (Sparrow SMS / Aakash SMS)

1. Create an account with the provider and get an API token.
2. Store the token in user-secrets (never in a file), e.g. `dotnet user-secrets set "Sms:Token" "..."`.
3. Write one class, e.g. `Services/SparrowSmsSender.cs`, that implements `ISmsSender`
   (one method: `SendAsync(phone, message)`) by calling the provider's HTTP API.
4. In `Program.cs` change one line:
   `builder.Services.AddSingleton<ISmsSender, DevSmsSender>();` → `...<ISmsSender, SparrowSmsSender>();`

Nothing else in the app needs to change.

---

## 2. Database changes (migration `MobileOtpLogin`)

| Table | Change | Why |
|-------|--------|-----|
| `Users` | `Email` can be empty (NULL) | Customers don't need an email any more. |
| `Users` | `PasswordHash` can be empty (NULL); customers' old passwords deleted | Customers log in by OTP. Admin passwords are kept. |
| `Users` | New column `LastLoginAt` | Shown in Admin → Customers. |
| `Users` | New **unique** index on `Phone` | One account per mobile number: the number *is* the login. |
| `Bookings` | `ContactEmail` can be empty | Email is optional at checkout. |
| `OtpCodes` | **New table**: `Phone`, `CodeHash`, `CreatedAt`, `ExpiresAt`, `FailedAttempts`, `UsedAt` | One row per code sent. Rows older than one day are deleted by the background job. |

The migration was applied automatically when the API started (Development mode).
The scripts in `scripts/` were re-exported after this change, so they already include it.

---

## 3. Backend files changed (`backend/SajiloYatra.Api`)

| File | What changed |
|------|--------------|
| `Helpers/NepalPhone.cs` | **New.** `Normalize("+977 984-1234567")` → `"9841234567"`, or `null` if it isn't a Nepali mobile number. Every place that receives a phone number uses it. |
| `Models/User.cs` | `Email` and `PasswordHash` are now optional (`string?`), new `LastLoginAt`. |
| `Models/OtpCode.cs` | **New.** One login code (only its hash). |
| `Models/Booking.cs` | `ContactEmail` is optional. |
| `Data/AppDbContext.cs` | New `OtpCodes` table; unique index on `Users.Phone`. |
| `Data/DbSeeder.cs` | Demo customers have no password. Sample customers get made-up numbers `98001xxxxx`, so a real person's number never opens a demo account. Some sample customers have no email. |
| `Services/SmsSender.cs` | **New.** `ISmsSender` interface + `DevSmsSender` (prints the SMS in the terminal). |
| `Services/OtpService.cs` | **New.** Creates, hashes, sends and checks codes, with all the limits above. |
| `Services/TokenService.cs` | The JWT no longer contains email/name (they can change); it carries the user id, phone and role. |
| `Services/SeatHoldService.cs` | The once-a-minute background job also deletes OTP rows older than one day. |
| `DTOs/AuthDtos.cs` | New `SendOtpRequest`, `VerifyOtpRequest`, `StaffLoginRequest`, `OtpSentResponse`. `AuthResponse` has `IsNewUser`. `RegisterRequest`/`LoginRequest` removed. `UpdateProfileRequest` now has name + optional email (phone can't be changed: it's the login). |
| `DTOs/BookingDtos.cs` | `ConfirmBookingRequest` has only `Passengers` + optional `ContactEmail`. |
| `DTOs/AdminDtos.cs` | `AdminUserDto` has optional email and `LastLoginAt`. |
| `Controllers/AuthController.cs` | Endpoints are now `otp/send`, `otp/verify`, `staff-login`, `me`, `profile`, `password` (staff only). `register` and `login` were removed. |
| `Controllers/BookingsController.cs` | `Confirm` takes the contact name and phone from the account, not from the form. Print-ticket lookup accepts `+977...` too. |
| `Controllers/Admin/AdminUsersController.cs` | Search works with customers who have no email; returns `LastLoginAt`. |
| `Program.cs` | Registers `ISmsSender` (DevSmsSender) and `OtpService`. |
| `Migrations/20261012101309_MobileOtpLogin.cs` | **New** migration (section 2), plus one SQL line that deletes customers' old passwords. |

### API endpoints (auth)

| Method & URL | Who | Body → Reply |
|--------------|-----|--------------|
| `POST /api/auth/otp/send` | anyone | `{ phone }` → `{ phone, expiresInSeconds, resendInSeconds, devCode }` |
| `POST /api/auth/otp/verify` | anyone | `{ phone, code }` → `{ token, expiresAt, user, isNewUser }` |
| `POST /api/auth/staff-login` | admins | `{ email, password }` → `{ token, expiresAt, user }` |
| `GET /api/auth/me` | logged in | → `user` |
| `PUT /api/auth/profile` | logged in | `{ fullName, email? }` → `user` |
| `PUT /api/auth/password` | admins | `{ currentPassword, newPassword }` |
| `POST /api/bookings/{code}/confirm` | owner | `{ passengers: [{ seatId, name }], contactEmail? }` |

---

## 4. Frontend files changed (`frontend/src`)

| File | What changed |
|------|--------------|
| `utils/phone.js` | **New.** Same Nepali-number rule as the backend (instant error message), plus `formatPhone` → `984-1234567`. |
| `api/client.js` | `sendOtp`, `verifyOtp`, `staffLogin` replace `register`/`login`. Errors now carry `retryAfter`, and the "wait 42 seconds" message from the server is shown instead of a generic one. |
| `context/AuthContext.jsx` | `loginWithOtp(phone, code)` and `staffLogin(email, password)`; new `needsName` flag (logged in, but no name yet). |
| `pages/AuthPages.jsx` | Rewritten. `LoginPage`: step 1 mobile number (with a fixed `+977` box), step 2 the 6-digit code (submits by itself on the 6th digit; "Change number"; "Resend code in 0:42"), step 3 name + optional email for new users. `StaffLoginPage`: email + password. `RegisterPage` removed. |
| `App.jsx` | New route `/staff-login`. `/register` now redirects to `/login`. |
| `components/ProtectedRoute.jsx` | Admin pages send visitors to `/staff-login`. A customer without a name is sent back to finish step 3. |
| `components/Header.jsx` | One "Log in / Sign up" button. The user menu shows the mobile number (email for admins). |
| `pages/CheckoutPage.jsx` | Contact name/phone boxes removed. Shows a green "verified" card with the account's name and number, then passenger names and an optional email. |
| `pages/ProfilePage.jsx` | Name + optional email are editable; the mobile number is shown but locked. The "Change password" card appears only for admins. |
| `pages/admin/AdminUsers.jsx` | Phone column first, "-" when there's no email, new "Last login" column. |
| `pages/InfoPages.jsx` | Privacy policy text updated (no passwords; optional email). |
| `styles/account.css` | Styles for the `+977` phone box, the big code box and the verified contact card. |

---

## 5. Try it yourself

1. Start the API and the web app as usual and open http://localhost:5173/login.
2. Type `9800000002` (demo customer) → **Send code**. Read the code in the dashed box or in the
   API terminal, and type it. You are logged in as "Demo Customer".
3. Log out. Type any new Nepali number, e.g. `9841234567`. After the code you'll be asked for your
   name. That's a brand-new account.
4. Try `+91 9876543210` or `01-4412345`. You'll see "Enter a valid Nepali mobile number".
5. Ask for a code twice quickly: "Please wait 60 seconds…". Type a wrong code: "4 attempts left".
6. Book a seat. At checkout you only type passenger names. Your name and number are filled in for you.
7. Admin: open http://localhost:5173/staff-login → `admin@sajiloyatra.com` / `Admin@12345`.

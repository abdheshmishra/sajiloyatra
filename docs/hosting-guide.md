# Hosting SajiloYatra for free (demo for testers)

This guide puts SajiloYatra on the internet for free so a few testers can try it.
Follow the steps in order. The first time takes about an hour, and most of that is waiting for builds.

> **Free hosting is for demos only.** The site "sleeps" when nobody uses it, so the first visit
> after a quiet period takes about a minute. Free plans change. If a screen looks different from
> this guide, check the provider's current pricing and docs page.

---

## The big picture

```
 Tester's phone / browser
          │  https://sajiloyatra.onrender.com
          ▼
 ┌─────────────────────────────────────────────┐        ┌──────────────────────┐
 │ Render (free Web Service, Singapore)        │  SQL   │ Neon (free Postgres) │
 │  one Docker container:                      │ ─────► │  database "neondb"   │
 │   - React website (files in wwwroot)        │        │                      │
 │   - ASP.NET Core API (/api/...)             │        └──────────────────────┘
 └─────────────────────────────────────────────┘
          ▲
          │ every "git push" → Render rebuilds and updates the site automatically
 GitHub (private repository with the code)
```

| Service | What it does for us | Account |
|---------|---------------------|---------|
| **GitHub** | Stores the code. Render reads it from here. | You already have one |
| **Neon** (neon.tech) | Free PostgreSQL database in the cloud | Sign up with your GitHub account |
| **Render** (render.com) | Builds the app and runs it on the internet, with free HTTPS | Sign up with your GitHub account |

Why **one** Render service for both website and API? The React files are copied into the API
(`wwwroot`), so everything has one address. There's no second service to configure, no CORS
problems, and no API address to set in the website.

---

## Part A: What was changed in the code (already done)

| File | Change, in simple words |
|------|------------------------|
| `Dockerfile` (new, project root) | The "recipe" Render follows. Step 1 builds the React website with Node. Step 2 builds the API with the .NET SDK. Step 3 makes a small package with only the .NET runtime, the API, and the website copied into `wwwroot`. |
| `.dockerignore` (new) | Tells Docker to skip `bin`, `obj`, `node_modules`, docs, etc. Faster builds, smaller package. |
| `render.yaml` (new) | A "Blueprint": Render reads it and creates the service by itself (free plan, Singapore, Docker, health check, auto-deploy). It also lists the settings Render must ask you for. |
| `backend/.../Program.cs` | 1) Listens on the port Render gives in the `PORT` variable. 2) **Demo mode** (`DemoMode=true`): adds demo data, keeps trips 30 days ahead, and shows the OTP on screen. 3) Creates or upgrades the database tables on every start, so an empty Neon database is set up by itself. 4) Reads the visitor's real IP from Render's proxy (`X-Forwarded-For`), so the "10 logins per minute" limit counts each visitor separately. 5) Serves the React website from `wwwroot`, sends React page addresses like `/trip/5` to `index.html`, and answers unknown `/api/...` addresses with a 404. 6) `/healthz` answers "ok" so Render knows the app is running. |
| `backend/.../Helpers/DatabaseUrl.cs` (new) | Neon gives the database address as a link (`postgresql://user:pass@host/db?sslmode=require`). .NET wants `Host=...;Username=...`. This converts the first into the second, and always uses encrypted (SSL) connections. |
| `backend/.../Controllers/AuthController.cs` | The OTP is returned to the login page while developing **or** when `DemoMode=true`. |
| `backend/.../appsettings.json`, `appsettings.Development.json` | The database password `P@ssw0rd` was removed (the code is now on GitHub). Your PC still works: the real password is in user-secrets. Added `"DemoMode": false` (the server switches it on). |
| `frontend/src/pages/AuthPages.jsx` | The code box now says "Demo mode: no real SMS is sent". |

Tested on the office PC: the published Release build ran in **Production** mode with `PORT`,
`DemoMode=true` and a Neon-style `postgresql://` link pointing at a brand-new empty database. It created
all tables and demo data. Home page, `/trip/5`, `/api/cities`, trip search, OTP login and staff login
all worked. The rate limit blocked visitor A after 10 tries while visitor B could still log in.
(Docker itself could not be tested on the office PC, because npm downloads are blocked inside Docker
on the office network. Render's network doesn't have that problem.)

---

## Part B: Steps for you

### Step 0: Secure your GitHub account (do this first)

Your GitHub password was typed into a chat, so treat it as exposed.

1. Go to **github.com → your photo (top right) → Settings → Password and authentication**.
2. **Change the password.**
3. On the same page, turn on **Two-factor authentication** (an authenticator app on your phone).

Never put passwords in code, documents or chats. GitHub doesn't accept your password for
`git push` anyway. It opens a browser login window instead.

### Step 1: Create an empty private repository on GitHub (2 minutes)

1. Go to **https://github.com/new**.
2. **Repository name:** `sajiloyatra`
3. Select **Private**. Only you (and people you invite) can see the code.
4. **Do not** tick "Add a README", ".gitignore" or "license". The repository must be empty.
5. Click **Create repository**.

### Step 2: Upload the code (push)

The project is already a git repository with the first commit made. Open a terminal in VS Code (bash):

```bash
cd /d/BusTicketBookingApp
git remote add origin https://github.com/11616633/sajiloyatra.git
git push -u origin main
```

- The first time, a **"Connect to GitHub"** window opens. Choose **Sign in with your browser**,
  log in to GitHub, and click **Authorize**. Git remembers this, so it's only needed once.
- When it finishes, refresh the GitHub page. You'll see all the project folders.

> If the office network blocks the browser login: on GitHub go to **Settings → Developer settings →
> Personal access tokens → Fine-grained tokens → Generate new token**, give it access to the
> `sajiloyatra` repository with **Contents: Read and write**, and paste that token when git asks
> for a password. Treat the token like a password.

### Step 3: Create the free database on Neon (5 minutes)

1. Go to **https://neon.tech** → **Sign up** → **Continue with GitHub**.
2. Create a project:
   - **Project name:** `sajiloyatra`
   - **Postgres version:** the newest offered (17 or 18 both work)
   - **Region:** **AWS Asia Pacific (Singapore)**, the same city as the Render server, so the database is fast.
3. On the project dashboard click **Connect**.
4. In the connection window:
   - Branch `main`, database `neondb`, role `neondb_owner`
   - Turn **Connection pooling OFF**. The app needs a direct connection to set up its tables.
   - Copy the **connection string**. It looks like
     `postgresql://neondb_owner:npg_XXXX@ep-something-123456.ap-southeast-1.aws.neon.tech/neondb?sslmode=require&channel_binding=require`
5. Keep it somewhere private (for example Notepad, not saved) for the next step. **It contains the
   database password: don't put it in any file in the project, and don't send it in chats.**

You **don't** need to create any tables. The app does that by itself on its first start.

### Step 4: Create the app on Render (10 to 15 minutes, mostly waiting)

1. Go to **https://render.com** → **Get Started** → **GitHub** (sign up with your GitHub account).
2. When Render asks for GitHub access, choose **Only select repositories** → `sajiloyatra` → **Install**.
3. In the Render dashboard click **New + → Blueprint**.
4. Pick the `sajiloyatra` repository → **Connect**. Render reads `render.yaml` and shows one service:
   **sajiloyatra** (Web Service, Docker, Free, Singapore).
5. Render asks for the settings marked secret:
   - **ConnectionStrings__DefaultConnection** → paste the Neon connection string from Step 3.
   - `Jwt__Key` is created automatically (a long random secret). `DemoMode` is already `true`.
6. Click **Apply** (or **Deploy Blueprint**).
7. Open the service → **Logs** tab. The first build takes about 5 to 10 minutes. You'll see:
   - `npm ci` / `vite build` (website), then `dotnet publish` (API)
   - then the app starting:
     ```
     Applying migration '20261006084645_InitialCreate'.
     Applying migration '20261012101309_MobileOtpLogin'.
     Now listening on: http://0.0.0.0:10000
     ```
     Before the "Applying migration" lines there is one red `Failed executing DbCommand ... __EFMigrationsHistory`.
     **That is normal on the very first start:** EF Core checks for its history table, sees the
     database is empty, and creates everything.
   - The status at the top turns green: **Live**.

> If the Blueprint screen gives an error, create the service by hand instead:
> **New + → Web Service** → pick the repository → **Language: Docker** → **Region: Singapore** →
> **Instance type: Free** → **Advanced** → **Health Check Path** `/healthz` → **Environment Variables**:
> `ConnectionStrings__DefaultConnection` = Neon string, `Jwt__Key` = any random text of 40+
> characters, `DemoMode` = `true` → **Deploy Web Service**.

### Step 5: Open and test the site

The address is shown at the top of the Render service page, e.g. **https://sajiloyatra.onrender.com**
(**the name `sajiloyatra` was already taken by another Render user**, so `https://sajiloyatra.onrender.com` shows someone else's "Tour Booking System" site, not ours. Render added a few letters to our address, e.g. `sajiloyatra-abcd.onrender.com`. Always use the link shown on your service page. To get a nicer name, change it under the service's **Settings → Name**, e.g. `sajiloyatra-nepal`).

Check these:

1. Home page loads, and searching **Kathmandu → Pokhara**, tomorrow, shows buses.
2. **Log in / Sign up** → your own mobile number → **Send code** → the code appears in the
   dashed "Demo mode" box → you're asked for your name → logged in.
3. Choose a bus → seats → checkout (only passenger names) → e-ticket.
4. **https://YOUR-ADDRESS/staff-login** → `admin@sajiloyatra.com` / `Admin@12345` → the admin panel opens.

### Step 6: Change the admin password (straight away)

The demo admin password `Admin@12345` is written in this project's documents, so anyone who has
seen them knows it.

1. Log in at `/staff-login`.
2. Click your name (top right) → **Profile** → **Change password** → choose a strong new password.

### Step 7: Share it with testers

Example message:

> Hi! Please try our bus ticket booking demo: https://sajiloyatra.onrender.com
> - The first time you open it, it can take up to a minute to start. Please wait.
> - Log in with your mobile number. This is a demo, so the code is shown on the screen (no SMS).
> - Tickets are **not real** and no payment is taken. Please don't enter sensitive personal details.
> Tell me anything that is confusing or broken. Thank you!

---

## Part C: Day-to-day

### Updating the live site

After you (or the assistant) change code on your PC:

```bash
cd /d/BusTicketBookingApp
git add -A
git commit -m "Describe the change in a few words"
git push
```

Render notices the push, rebuilds (about 5 minutes), and switches to the new version. The site
stays up during the build. Progress is under the service's **Events** and **Logs** tabs.

### Database changes (migrations)

When a new migration is added, nothing extra is needed: the app applies it to Neon automatically
on its next start after the push.

### Looking at the hosted database

Neon dashboard → **Tables** (browse rows) or **SQL Editor** (run queries).

### Optional: use your PC's data instead of fresh demo data

Not needed for a demo. If you want it anyway, do it **before Step 4** (on the still-empty Neon
database), from a PC whose network allows PostgreSQL port 5432 (the office network may block it):

```bash
"/c/Program Files/PostgreSQL/18/bin/psql.exe" "PASTE-THE-NEON-CONNECTION-STRING-HERE" -f /d/BusTicketBookingApp/scripts/00_full_database.sql
```

Paste the connection string only in your own terminal. Don't save it in a file.

---

## Troubleshooting

| What you see | What it means / what to do |
|--------------|----------------------------|
| Site takes ~1 minute to open | Normal on the free plan: the app was asleep after 15 minutes without visitors. |
| Build fails at `npm ci` | `frontend/package-lock.json` doesn't match `package.json`. Run `npm install` on a PC with normal internet, commit the new lock file, push. |
| Logs: `ConnectionStrings:DefaultConnection is not set` | The environment variable is missing or misspelled. It needs **two** underscores: `ConnectionStrings__DefaultConnection`. Render → service → **Environment**. |
| Logs: `Jwt:Key must be at least 32 characters` | Set `Jwt__Key` (two underscores) to a random text of 40+ characters. |
| Logs: errors connecting to the database / timeout | Re-copy the Neon string with **pooling off** (no `-pooler` in the host name). Check the Neon project isn't deleted or out of free hours (Neon dashboard). |
| Login page doesn't show the code | `DemoMode` must be `true` in Render → **Environment**. Save, then Render restarts the app. |
| "Too many attempts" for testers | Limit is 10 login requests per minute per person and 1 code per minute per number. Wait a minute. |
| No buses in search | Trips are only added while `DemoMode=true`. Every restart tops trips up to 30 days ahead. |
| Something else | Render → service → **Logs** shows the error. Copy the red lines to the assistant. |

---

## Later: from demo to real

1. **Real SMS**: get a Sparrow SMS or Aakash SMS account, add the token as an environment variable on Render,
   add a sender class (see `docs/phase-01b-mobile-otp-login.md`), then set **`DemoMode=false`**.
   (With `DemoMode=false` the OTP is no longer shown and no demo data is added.)
2. **Paid plans** (no sleeping): Render's paid instance and a Neon paid plan, when real customers start using it.
3. **Your own domain** (e.g. sajiloyatra.com.np): Render → service → **Settings → Custom Domains**.
4. **Online payment** (eSewa/Khalti): Phase 2.

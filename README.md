# ClaimNow — Expense Approvals

An expense claim submission and approval app built with **Node.js, Express, React (Vite), and MongoDB**.  
Employees submit Travel/Meals claims in INR and track decisions. Finance reviews all claims, gets bell notifications for new submissions, approves pending claims, or rejects them with a required reason.

- **Demo URL:** `https://claim-now-xi.vercel.app/`

---

## Features

- **Server-verified sessions:** Passwords hashed with `bcryptjs`; login creates a SHA-256 hashed session token in MongoDB stored in an `HttpOnly`, `SameSite=Lax` cookie. Any `userId`, `employeeId`, or `role` sent by the client is ignored.
- **Role-based access control:**
  - Employees can only view their own claims (`GET /api/claims` is filtered server-side; accessing another employee's claim via `GET /api/claims/:id` returns `403 Forbidden`).
  - Finance sees all claims and is the only role allowed to approve or reject (`403` otherwise).
- **Strict server validation:** Rejects missing/blank fields, categories outside `Travel` / `Meals`, amounts `<= 0` or with more than 2 decimal places, and blank rejection reasons. React forms use `noValidate` so server validation errors render directly beneath each field.
- **Unique IDs & audit history:** Every claim receives an atomic unique `claimCode` (`CLM-0001`, `CLM-0002`, ...), starts as `Pending`, and stores a chronological `history` array (`status`, `actorName`, `actorRole`, `note`, `timestamp`).
- **Concurrency-safe decisions:** Approve/reject uses a single atomic `Claim.findOneAndUpdate({ _id, status: "Pending" }, ...)` so only one decision can succeed even when two requests arrive simultaneously (the second returns `409 Conflict`).
- **Finance notification bell:** New claim submissions create unread MongoDB notifications for all Finance users. Finance sees an unread count badge and dropdown popover in the top bar (polls every 10s, opens the claim review modal on click, supports marking one or all read).
- **Filtering & persistence:** Filter by `All`, `Pending`, `Approved`, or `Rejected` (synced to `?status=...` in the URL). Claims and sessions persist across page refreshes.

---

## Tech Stack

- **Backend:** Node.js (v22+, ESM), Express 4, Mongoose 8, `bcryptjs`, `cookie-parser`, `helmet`, `cors`, `dotenv`
- **Frontend:** React 18, Vite 6, plain CSS
- **Database:** MongoDB (local or Atlas)
- **Tests:** Node built-in test runner (`node:test`, `node:assert/strict`) + `supertest`

---

## Project Structure

```text
ClaimNow/
├── package.json                 # Root helper scripts
├── .env.example                 # Environment variable template (no real secrets)
├── server/
│   ├── src/
│   │   ├── app.js               # Express app factory (exported for tests)
│   │   ├── index.js             # DB connect + HTTP server entry point
│   │   ├── config/              # env.js, db.js
│   │   ├── models/              # User, Session, Claim, Counter, Notification
│   │   ├── middleware/          # auth.js, errorHandler.js
│   │   ├── validators/          # claims.js
│   │   ├── controllers/         # authController.js, claimController.js, notificationController.js
│   │   ├── routes/              # auth.js, claims.js, notifications.js
│   │   └── scripts/seed.js      # Idempotent fictional sample data seeder
│   └── tests/claims.test.js     # Automated API integration tests
└── client/
    ├── vite.config.js           # Dev proxy /api -> http://127.0.0.1:5000
    └── src/
        ├── App.jsx
        ├── api.js
        ├── styles.css
        └── components/          # LoginForm, ClaimForm, ClaimFilters, ClaimTable, ClaimDetailModal, NotificationBell
```

---

## Setup (Local Development)

### Prerequisites
- Node.js **20+** (tested on `v22.21.1`)
- MongoDB running locally (`mongodb://127.0.0.1:27017`) or a MongoDB Atlas connection string

### 1. Install dependencies
```powershell
npm run install:all
```

### 2. Configure environment variables
Copy `.env.example` to `.env` (never commit `.env`):
```powershell
Copy-Item .env.example .env
```

Update `.env` values as needed:

| Variable | Description | Default / Example |
| --- | --- | --- |
| `PORT` | Express server port | `5000` |
| `NODE_ENV` | `development` or `production` | `development` |
| `MONGO_URI` | Main MongoDB connection string | `mongodb://127.0.0.1:27017/claimnow` |
| `MONGO_TEST_URI` | Dedicated test DB (**must contain `test`**) | `mongodb://127.0.0.1:27017/claimnow_test` |
| `SESSION_TTL_HOURS` | Session cookie expiry in hours | `24` |
| `COOKIE_SECURE` | Send cookie over HTTPS only (`true` in prod) | `false` |
| `CLIENT_ORIGIN` | Optional CORS origin (only if frontend & API are on different origins) | *(unset)* |
| `DEMO_PASSWORD` | Password used by `npm run seed` for fictional demo accounts | `ChangeMe123!` |
| `ENABLE_DEMO_AUTOFILL` | Lets login demo cards autofill `DEMO_PASSWORD` (`false` by default in prod) | `true` in dev |

> Whenever you change `MONGO_URI` or `DEMO_PASSWORD`, restart the server (`node --watch` does not reload `.env`) and re-run `npm run seed`.

### 3. Seed sample data
```powershell
npm run seed
```

### 4. Start backend & frontend

**Development mode (two terminals):**
```powershell
# Terminal 1 — API on http://localhost:5000
npm run dev:server

# Terminal 2 — React app on http://localhost:5173 (proxies /api to :5000)
npm run dev:client
```

**Production-style local preview (single server):**
```powershell
npm run build
npm start
# Open http://localhost:5000
```

---

## Sample Data (Fictional)

All accounts and claims created by `npm run seed` are fictional. Each user's password is set from your local `DEMO_PASSWORD` env var (hashed with `bcryptjs` in MongoDB).

### Accounts
| Name | Email | Role |
| --- | --- | --- |
| Asha Rao | `asha.rao@claimnow.example` | `employee` |
| Rohan Mehta | `rohan.mehta@claimnow.example` | `employee` |
| Priya Nair | `priya.nair@claimnow.example` | `finance` |

### Claims (seeded only when the `claims` collection is empty)
| Claim ID | Employee | Category | Amount (INR) | Status | Purpose |
| --- | --- | --- | ---: | --- | --- |
| `CLM-0001` | Asha Rao | Travel | ₹4,250 | Approved | Airport cab and metro pass for Bengaluru workshop |
| `CLM-0002` | Asha Rao | Meals | ₹1,450 | Pending | Team lunch during quarterly planning |
| `CLM-0003` | Rohan Mehta | Travel | ₹7,800 | Pending | Return train tickets for Pune partner meeting |
| `CLM-0004` | Rohan Mehta | Meals | ₹2,600 | Rejected | Weekend dinner without client attendee list |

---

## API Endpoints

All `/api/claims*` and `/api/notifications*` routes require a valid `claimnow_session` cookie (`401` otherwise).

| Method | Endpoint | Access | Notes |
| --- | --- | --- | --- |
| `GET` | `/api/health` | Public | Server & DB status |
| `GET` | `/api/auth/demo-config` | Public | Demo account list; includes `demoPassword` only when `ENABLE_DEMO_AUTOFILL=true` |
| `POST` | `/api/auth/login` | Public | Verifies email + password, sets `HttpOnly` cookie |
| `POST` | `/api/auth/logout` | Auth | Deletes DB session, clears cookie |
| `GET` | `/api/auth/me` | Auth | Returns logged-in user |
| `GET` | `/api/claims?status=` | Auth | Own claims for Employee, all for Finance; optional `Pending` / `Approved` / `Rejected` filter |
| `GET` | `/api/claims/:id` | Owner / Finance | Full claim + `history` (`403` for another employee) |
| `POST` | `/api/claims` | Auth | Creates `Pending` claim using only `{ category, amount, purpose }` and notifies Finance |
| `POST` | `/api/claims/:id/approve` | Finance only | Atomic `Pending` → `Approved` (`409` if already decided) |
| `POST` | `/api/claims/:id/reject` | Finance only | Requires non-blank `{ reason }`; atomic `Pending` → `Rejected` (`409` if already decided) |
| `GET` | `/api/notifications` | Finance only | Latest 30 notifications + `unreadCount` |
| `PATCH` | `/api/notifications/:id/read` | Finance only | Marks one notification read |
| `POST` | `/api/notifications/read-all` | Finance only | Marks all notifications read |

---

## How to Run Tests

Make sure MongoDB is reachable at `MONGO_TEST_URI` (safety guard refuses to run unless the URI contains `test`), then run:

```powershell
npm test
```

The suite (`server/tests/claims.test.js`) runs **11 integration tests** covering:
1. Unauthenticated requests blocked (`401`)
2. Zero and negative amounts rejected (`400`) with **no record saved**
3. Blank purpose and invalid category rejected (`400`) with no record saved
4. Client-supplied `employeeId`, `role`, and `status` ignored on creation
5. Employee **cannot** access another employee's claim (`403` detail, excluded from list; Finance sees all)
6. Employees cannot approve or reject claims (`403`)
7. Rejecting without a reason (or whitespace) fails (`400`) and leaves the claim `Pending`
8. Second decision on a completed claim fails (`409`)
9. Concurrent approve + reject requests (`Promise.all`) allow **only one** decision (`[200, 409]`)
10. Status filtering works and unknown status values fail (`400`)
11. New claims notify Finance; employees get `403` on `/api/notifications`; mark-one and mark-all read work

---

## Deployment Steps (Single-Service)

Deploying Express + the built React `client/dist` as **one web service** keeps the frontend and API on the same origin, which avoids cross-site cookie issues.

1. **Create a MongoDB Atlas database**
   - Provision a free M0 cluster, create a database user, and copy the SRV connection string (pointing to `/claimnow`).
   - Allow network access for your hosting platform.
2. **Deploy on Render / Railway / similar Node host**
   - **Root directory:** repo root (`ClaimNow`)
   - **Build command:**
     ```bash
     npm --prefix server install && npm --prefix client install && npm run build
     ```
   - **Start command:**
     ```bash
     npm start
     ```
   - Express automatically detects `client/dist` and serves the React SPA alongside `/api/*`.
3. **Configure environment variables on the host**
   - `NODE_ENV=production`
   - `MONGO_URI=<your-atlas-uri>`
   - `COOKIE_SECURE=true` (required over HTTPS)
   - `SESSION_TTL_HOURS=24`
   - `DEMO_PASSWORD=<strong-fictional-demo-password>`
   - `ENABLE_DEMO_AUTOFILL=false` (recommended outside private demos; set `true` only if you want reviewers to click-to-fill the fictional demo password)
4. **Seed the production database once**
   - Run `npm run seed` from the host shell (or locally with `MONGO_URI` pointed at Atlas).
5. **Verify**
   - Open `https://<your-app>/api/health` → expect `{"status":"ok","database":"connected"}`.
   - Open `https://<your-app>` and verify login, claim submission, refresh persistence, Finance notification bell, and approval/rejection.
   - Paste the live URL into **Demo URL** at the top of this README.

---

## Limitations & Known Shortcuts

- **Polling for notifications:** The Finance bell polls `/api/notifications` every 10 seconds (plus on tab focus and dropdown open) rather than using WebSockets or Server-Sent Events. Existing claims created before the notification feature do not retroactively generate alerts.
- **No multi-document transaction:** `Claim.create` and `Notification.insertMany` run sequentially (works on standalone MongoDB without requiring a replica set).
- **Demo auth scope:** No user registration, password reset, email verification, or login rate limiting. `ENABLE_DEMO_AUTOFILL` returns `DEMO_PASSWORD` from `/api/auth/demo-config` strictly for fictional demo accounts (disabled by default when `NODE_ENV=production`).
- **Dependency audit advisory:** `npm --prefix server audit --omit=dev` currently flags 2 critical advisories in the `mongodb` driver bundled with `mongoose@8.x`; the suggested fix is upgrading to `mongoose@9.x` (breaking major version, not yet applied/tested).
- **Tests require MongoDB:** Integration tests use a real MongoDB instance via `MONGO_TEST_URI` rather than an in-memory MongoDB binary. There are no automated frontend/E2E browser tests yet.
- **UI navigation:** Claim details open in an in-page modal rather than a deep-linkable URL (e.g. `/claims/CLM-0001`), and there is no pagination or receipt file upload.
- **No CSRF token header:** Protected with `HttpOnly` + `SameSite=Lax` cookies, which suits single-origin deployments.

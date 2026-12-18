# ShelfLife

> Know what's in your shared kitchen, claim it before it expires, and cook with what you have.

**Live demo:** [shelf-life-ecru.vercel.app](https://shelf-life-ecru.vercel.app/)  |  **Stack:** MongoDB · Express · React · Node.js  |  **AI tool:** Code0 (VS Code extension)

ShelfLife is a shared-pantry expiry tracker for hostels and shared flats.

In shared homes, groceries get bought twice, forgotten at the back of the fridge, or thrown out after they expire, because nobody knows who owns what or what needs to be eaten tonight. ShelfLife tracks every item across your household's fridge, pantry shelf, and freezer, warns before items expire, lets flatmates claim near-expiry items, suggests recipes weighted toward food that is going off soon, and reports monthly food saved vs. wasted.

---

## Table of Contents

1. [Features](#features)
2. [User Workflow](#user-workflow)
3. [Tech Stack](#tech-stack)
4. [Architecture](#architecture)
5. [Project Structure](#project-structure)
6. [Setup and Installation](#setup-and-installation)
7. [Running the App](#running-the-app)
8. [API Overview](#api-overview)
9. [Screenshots and Demo](#screenshots-and-demo)
10. [Testing](#testing)
11. [Bugs Found and Fixed](#bugs-found-and-fixed)
12. [AI Development Experience with Code0](#ai-development-experience-with-code0)
13. [Known Limitations](#known-limitations)
14. [Future Improvements](#future-improvements)

---

## Features

- **Households and invite codes:** Create a household (you become the owner) or join an existing flat with a 6-character invite code (you become a member). Owners can regenerate invite codes; members can leave anytime.
- **Pantry shelves (CRUD and filters):** Track items with name, quantity, unit (pcs, g, kg, ml, l, pack, dozen), category, storage location (fridge, shelf, freezer), owner, expiry date, and status (Fresh, Use soon, Expired, Eaten, Wasted). Search, filter, sort, and paginate.
- **Expiry radar:** A day-by-day ruler (within 3, 7, or 14 days, plus optional expired items) ordered by urgency, with icon + colour + text badges and variable "freshness typography" that gets narrower and heavier as expiry nears.
- **Atomic claim system:** Claim near-expiry or shared items ("I'll eat this tonight") with optimistic UI. If two flatmates claim at the same moment, exactly one succeeds and the other gets a `409 Conflict` with an automatic rollback. Owners can mark items free for anyone or release claims.
- **Cook with what you have:** A MongoDB aggregation pipeline ranks seeded recipes by ingredient match ratio and boosts recipes that use items expiring within 3 days, showing matched, urgent, and missing ingredients.
- **Monthly waste report:** A single `$facet` aggregation returns items saved vs. wasted, waste rate, waste by category (Recharts bar chart), at-risk counts, and a per-member Rescue Scoreboard.
- **Daily expiry job, weekly digest, and 90-day TTL:** `node-cron` runs daily at 00:05 (in `APP_TIMEZONE`) and on startup to move items Fresh → Use soon → Expired. On Mondays at 08:00 it builds a weekly household digest (sent via Resend when `RESEND_API_KEY` is set, otherwise shown as an in-app preview). A MongoDB TTL index on `consumedAt` deletes Eaten/Wasted records after 90 days.
- **Barcode lookup (Open Food Facts):** Enter an 8–14 digit barcode in the Add Item modal to auto-fill product name, category, quantity, and unit.
- **Auto-built shopping list:** Marking an item Eaten or Wasted adds it to the household shopping list when no active stock remains. Supports manual add, sync from history, check-off, and one-click restock back to the pantry.
- **Auth and household isolation:** bcryptjs password hashing, JWT authentication, Zod validation, a central error handler, Helmet, CORS, and rate-limited auth endpoints. Every item query is scoped to the authenticated user's household.

## User Workflow

1. **Register / log in** with name, email, and password.
2. **Create a household** or **join one** with an invite code.
3. **Add items** to the fridge, shelf, or freezer (manually or by barcode).
4. Check the **Expiry Radar** to see what must be used soon.
5. **Claim** an item you will eat, or mark it free for flatmates.
6. Open **Recipes** to cook with what's about to expire.
7. Mark items **Eaten** or **Wasted**, and the **shopping list** updates itself.
8. Review the **Waste Report** each month.

## Tech Stack

| Layer | Technologies |
|---|---|
| Frontend | React 18, Vite 6, React Router v6, Axios, Recharts, CSS Modules + Custom Properties |
| Backend | Node.js, Express.js, Zod, jsonwebtoken, bcryptjs, node-cron, helmet, cors, morgan, express-rate-limit |
| Database | MongoDB + Mongoose 8 |
| Testing | Jest, Supertest, mongodb-memory-server, Node's built-in `node:test` |
| External APIs | Open Food Facts (barcode lookup), Resend (optional email digest) |
| AI tooling | Code0 VS Code extension |

## Architecture

```mermaid
flowchart LR
  A["React + Vite client"] -->|"Axios + JWT"| B["Express API"]
  B --> C["Auth + Zod validation middleware"]
  C --> D["Controllers (thin)"]
  D --> E["Services (business logic)"]
  E --> F[("MongoDB via Mongoose")]
  G["node-cron jobs"] --> E
  E -->|"barcode lookup"| H["Open Food Facts"]
  E -->|"weekly digest"| I["Resend (optional)"]
```

**Design decisions**

- **Thin controllers, logic in services:** controllers only parse input and shape responses. Business logic lives in `services/`, which makes it testable without HTTP.
- **Household scoping everywhere:** the household comes from the authenticated user, never from the request body. Accessing another household's item returns `404`, not `403`, so the API never reveals whether an ID exists.
- **Race-safe claiming:** a claim is a single atomic `findOneAndUpdate` filtered on `claimedBy: null`, so two simultaneous claims cannot both succeed.
- **Timezone-safe dates:** expiry comparisons use calendar-date helpers in `APP_TIMEZONE`, not raw UTC timestamps.
- **One error pipeline:** Zod, Mongoose, duplicate-key, cast, and JWT errors are all mapped to consistent `{ success, message, data }` responses by a central handler.

## Project Structure

```text
shelflife/
├── server/
│   ├── server.js                  # Entry point: DB connect, startup expiry sync, HTTP server
│   ├── .env.example
│   ├── src/
│   │   ├── app.js                 # Express app factory (exported for Supertest)
│   │   ├── constants.js           # Shared enums and TTL constants
│   │   ├── config/                # env.js, db.js
│   │   ├── models/                # User, Household, Item, Recipe
│   │   ├── validators/            # Zod schemas (auth, household, item, report, common)
│   │   ├── middleware/            # auth.js, validate.js, errorHandler.js
│   │   ├── controllers/           # Thin route handlers
│   │   ├── services/              # itemService, recipeService, reportService
│   │   ├── routes/                # auth, household, item, recipe, report routes
│   │   ├── jobs/                  # expiryJob.js (node-cron)
│   │   ├── seed/                  # data.js, seed.js (idempotent demo household + 12 recipes)
│   │   └── utils/                 # AppError, asyncHandler, apiResponse, dates
│   └── tests/                     # Jest + Supertest + mongodb-memory-server suites
├── client/
│   ├── index.html
│   ├── vite.config.js             # Dev proxy /api -> http://localhost:5000
│   ├── .env.example
│   └── src/
│       ├── main.jsx
│       ├── App.jsx                # Routes and providers
│       ├── api/client.js          # Axios instance, JWT and 401-logout interceptors
│       ├── context/               # AuthContext, ToastContext
│       ├── hooks/                 # useItemActions (optimistic claim + 409 rollback)
│       ├── components/            # AppShell, ProtectedRoute, Shelf, ItemTile, ItemForm, Modal, RadarRuler, ...
│       ├── pages/                 # Login, Register, Household, Dashboard, Radar, Recipes, Report, Styleguide
│       ├── styles/                # Design tokens, typography, base, app layout
│       └── utils/                 # constants, items, permissions, radar (+ radar.test.js)
├── docs/
│   ├── code0-log.md               # Full Code0 development activity log
│   └── screenshots/               # App screenshots
└── README.md
```

## Setup and Installation

### Prerequisites

- Node.js 18 or newer
- MongoDB running locally (default `mongodb://127.0.0.1:27017/shelflife`) or a MongoDB Atlas connection string

### 1. Clone and install

```bash
git clone https://github.com/Sriya1505/Shelf-life.git
cd Shelf-life

# Backend
cd server
npm install

# Frontend
cd ../client
npm install
```

### 2. Configure environment variables

In `server/`, copy the example file and edit it:

```bash
cd server
cp .env.example .env
```

| Variable | Default | Purpose |
|---|---|---|
| `PORT` | `5000` | API port |
| `MONGO_URI` | `mongodb://127.0.0.1:27017/shelflife` | MongoDB connection string |
| `JWT_SECRET` | *(set your own)* | Long random string used to sign tokens |
| `JWT_EXPIRES_IN` | `7d` | Token lifetime |
| `CLIENT_ORIGIN` | `http://localhost:5173` | Allowed CORS origin |
| `APP_TIMEZONE` | `Asia/Kolkata` | Timezone for expiry calculations and cron |
| `ENABLE_CRON` | `true` | Turn scheduled jobs on or off |
| `RESEND_API_KEY` | *(optional)* | Enables real weekly digest emails; without it the digest runs in preview mode |

In `client/`, `.env.example` leaves `VITE_API_URL` blank, so Vite proxies `/api` to `http://localhost:5000` during development.

> Never commit your real `.env` file. Only `.env.example` belongs in the repository.

### 3. Seed demo data (recommended)

```bash
cd server
npm run seed
```

This creates a demo household with members, items at varied expiry dates, and 12 recipes. It is safe to re-run.

**Demo login:** `{{DEMO_EMAIL}}` / `{{DEMO_PASSWORD}}`

## Running the App

**1. Start the backend API**

```bash
cd server
npm run dev
```

**2. Start the React frontend** (in a second terminal)

```bash
cd client
npm run dev
```

**3. Open the app** at [http://localhost:5173](http://localhost:5173).

> **Try it without installing:** open the [live demo](https://shelf-life-ecru.vercel.app/). If the first load is slow, the free-tier API server may be waking up. Give it up to a minute, then refresh.

## API Overview

All responses use the envelope `{ success, message, data }` (plus `errors` on validation failures).

| Method | Endpoint | Auth / Scope | Description |
|---|---|---|---|
| GET | `/api/health` | Public | Health check |
| POST | `/api/auth/register` | Public (rate-limited) | Register user, returns JWT + user |
| POST | `/api/auth/login` | Public (rate-limited) | Authenticate, returns JWT + session |
| GET | `/api/auth/me` | JWT | Current user and household |
| POST | `/api/households` | JWT | Create household and 6-char invite code |
| POST | `/api/households/join` | JWT | Join household by invite code |
| GET | `/api/households/me` | JWT + Household | Household details and members |
| POST | `/api/households/leave` | JWT + Household | Leave household |
| POST | `/api/households/invite-code` | JWT + Owner | Regenerate invite code |
| GET | `/api/items` | JWT + Household | List items (filters, search, pagination, sort) |
| POST | `/api/items` | JWT + Household | Create pantry item |
| GET | `/api/items/expiring?days=3` | JWT + Household | Expiry radar items sorted by expiry date |
| GET | `/api/items/barcode/:code` | JWT + Household | Open Food Facts lookup by barcode |
| GET | `/api/items/:id` | JWT + Household | Get one household-scoped item |
| PUT | `/api/items/:id` | JWT + Owner / HH Owner | Update item |
| DELETE | `/api/items/:id` | JWT + Owner / HH Owner | Delete item |
| PATCH | `/api/items/:id/claim` | JWT + Household | Atomic claim (`{}`) or toggle shared (`{ shared }`) |
| DELETE | `/api/items/:id/claim` | JWT + Claimer / Owner | Release claim |
| PATCH | `/api/items/:id/status` | JWT + Owner / Claimer | Mark Eaten or Wasted (sets `consumedAt`, updates shopping list) |
| GET | `/api/recipes` | JWT | List all recipes |
| GET | `/api/recipes/suggestions` | JWT + Household | Ranked recipe matches weighted by expiring items |
| GET | `/api/reports/waste` | JWT + Household | Monthly waste report (`?month=YYYY-MM`) |
| GET | `/api/reports/digest` | JWT + Household | Weekly digest preview |
| POST | `/api/reports/digest/send` | JWT + Household | Send weekly digest (or preview if no API key) |
| GET | `/api/shopping-list` | JWT + Household | List shopping list items |
| POST | `/api/shopping-list` | JWT + Household | Add manual shopping item |
| POST | `/api/shopping-list/sync` | JWT + Household | Sync unstocked items from consumed history |
| PATCH | `/api/shopping-list/:id` | JWT + Household | Toggle checked state or quantity |
| DELETE | `/api/shopping-list/checked` | JWT + Household | Clear checked items |
| DELETE | `/api/shopping-list/:id` | JWT + Household | Remove shopping item |

**Status codes used:** `200`, `201`, `400` (validation), `401` (auth), `403` (role), `404` (not found or other household), `409` (duplicate email / already claimed), `429` (rate limit), `502` (barcode upstream failure).

## Screenshots and Demo

**Live app:** https://shelf-life-ecru.vercel.app/

### 1. Dashboard (Shelves)

![ShelfLife Dashboard](dashboard.png)

### 2. Expiry Radar

![Expiry Radar](expiry%20radar.png)

### 3. Waste Report

![Waste Report](waste%20report.png)


## Testing

### Backend (`server/`)

Uses Jest, Supertest, and `mongodb-memory-server`, so no external MongoDB is needed to run tests.

```bash
cd server
npm test
```

Latest verified run: **{{SUITES}} suites, {{TESTS}} tests passing.**

| Suite | What it covers |
|---|---|
| `auth.test.js` | Registration, duplicate email `409`, login `401` handling, `/me` |
| `household.test.js` | Create, join by code, regenerate code, owner/member permissions, leave |
| `items.test.js` | Zod validation, CRUD, filtering, pagination, sorting |
| `barcode.test.js` | Open Food Facts mapping, `404` unknown product, `400` validation, `502` upstream failure |
| `shopping.test.js` | Auto-adding consumed items, duplicate avoidance, manual CRUD, cross-household isolation |
| `digest.test.js` | Weekly digest aggregation, preview vs. Resend delivery, scheduled job |
| `authorization.test.js` | Cross-household `404` isolation across item routes, lists, radar, reports |
| `claim.test.js` | Claim, share, release, status transitions, and a `Promise.all` concurrent-claim race test (one `200`, one `409`) |
| `expiry.test.js` | Timezone-safe date helpers (Asia/Kolkata vs. UTC), `runExpiryUpdate` transitions |
| `recipes-report.test.js` | Recipe ranking and urgency bonus, monthly `$facet` waste report, rescue scoreboard |

### Frontend (`client/`)

```bash
cd client
node --test src/utils/radar.test.js
npm run build
```

Latest verified run: radar helper unit tests passing and a clean Vite production build.

### Manual testing performed

- Registered two users in one household and claimed the same item from both sessions: one succeeded, the other received the conflict message.
- Verified in MongoDB Compass that items are always stored with the correct `household`.
- Sent requests with another household's token to confirm `404` responses.
- Exercised barcode lookup, shopping list sync, and digest preview from the UI.

## Bugs Found and Fixed

| Bug | Cause | Fix | How I verified |
|---|---|---|---|
| Items flipped to "Expired" a day early or late around midnight | Expiry dates were compared as raw UTC timestamps against the local calendar day (Asia/Kolkata) | Added timezone-safe calendar-date helpers in `utils/dates.js` and used them in the expiry job and radar queries | `expiry.test.js` covers Asia/Kolkata vs. UTC boundaries and the Fresh → Use soon → Expired transitions |
| Two flatmates could claim the same item at the same moment | A read-then-write claim let both requests pass the "unclaimed" check | Replaced it with one atomic `findOneAndUpdate` filtered on `claimedBy: null`; the client rolls back and shows a message on `409` | `claim.test.js` runs concurrent claims with `Promise.all`: exactly one `200` and one `409` |
| Item IDs from another household could be probed | Responses distinguished "forbidden" from "not found", which reveals that an ID exists | Scoped every query by the authenticated user's household and return `404` for other households' items | `authorization.test.js` checks cross-household `404` across item routes, lists, radar, and reports |
| Refreshing a deep link (e.g. `/radar`) on the deployed site returned a 404 | Vercel looked for a static file at that path in a single-page app | Added a rewrite rule in `vercel.json` that serves `index.html` for all routes | Refreshed `/radar` and `/recipes` on the live deployment |

## AI Development Experience with Code0

I used the **Code0 VS Code extension** throughout development for understanding the codebase, building endpoints and components, debugging, refactoring, and writing tests. I gave it structured prompts (CONTEXT / TASK / CONSTRAINTS / OUTPUT) and treated every output as a draft to review.

**What I did not delegate:** core architecture decisions, security boundaries (household scoping, JWT handling, never trusting client-supplied owner/household fields), and final verification of behavior.
### Activity 1: Reviewing the data model and household scoping

- **How Code0 helped:** I gave it my Mongoose schemas (User, Household, Item, Recipe) and asked it to review indexes, household-scoping risks, and the TTL index on `consumedAt` before changing anything.
- **What I verified independently:** I read every item query to confirm it filters by the authenticated user's household, and checked in MongoDB Compass that stored items carry the right `household`. I tested with another household's token and confirmed a `404` response.
- **Outcome:** Household comes only from the authenticated user, never the request body, and cross-household access returns `404` (covered by `authorization.test.js`).

### Activity 2: Atomic claim endpoint

- **How Code0 helped:** I asked it to implement `PATCH /api/items/:id/claim` as a single atomic `findOneAndUpdate` filtered on `claimedBy: null`, distinguishing `404` from `409`.
- **What I verified independently:** I fired two simultaneous claims and confirmed exactly one returned `200` and the other `409`, then encoded this as a `Promise.all` race test in `claim.test.js`.
- **Outcome:** Race-safe claiming, with optimistic UI and automatic rollback on `409` in the React client.

### Activity 3: Recipe-ranking aggregation pipeline

- **How Code0 helped:** I asked it to build the pipeline behind `/api/recipes/suggestions`, scoring recipes by ingredient match ratio with a bonus for items expiring within 3 days, and to explain each stage.
- **What I verified independently:** I compared the ranked output against hand-computed matches on the seed data, and checked case-insensitive matching and missing-ingredient output.
- **Outcome:** Ranked suggestions showing matched, urgent, and missing ingredients, tested in `recipes-report.test.js`.

### Activity 4: Timezone-safe expiry logic

- **How Code0 helped:** I used it to debug and refactor expiry calculations so items are compared by calendar date in `APP_TIMEZONE` instead of raw UTC timestamps, and to structure `runExpiryUpdate` so it can be tested without waiting for cron.
- **What I verified independently:** I tested dates around midnight in Asia/Kolkata vs. UTC and confirmed status transitions (Fresh → Use soon → Expired).
- **Outcome:** Timezone-safe date helpers in `utils/dates.js`, covered by `expiry.test.js`.

### Activity 5: Writing and hardening tests

- **How Code0 helped:** I asked it to generate Jest + Supertest + mongodb-memory-server tests for auth, validation, authorization, claiming, barcode lookup, and shopping list behavior.
- **What I verified independently:** I ran the suite and deliberately broke the code (e.g. removed the household filter) to confirm the tests failed, and rewrote tests that passed for the wrong reason.
- **Outcome:** A backend suite of {{N}} tests across 10 files that runs without an external MongoDB.

## Known Limitations

- **Seeded recipe collection:** recipes are a fixed catalog of 12 dishes; users cannot create their own yet.
- **Expiry dates are entered manually:** barcode lookup fills name, category, quantity, and unit, but printed dates vary by package, so expiry is entered by hand.
- **Email digest needs an API key:** without `RESEND_API_KEY` the weekly digest runs in preview mode (shown on the Waste Report page). Push notifications are not implemented.
- **Single household per user:** each user belongs to one household at a time.
- **Token storage:** the JWT is stored client-side, which carries the usual XSS trade-off. There are no refresh tokens or password-reset flow.
- **Test coverage:** backend flows are covered by integration tests; the frontend only has unit tests for the radar helpers and no end-to-end tests.

## Future Improvements

- OCR / camera scanning for expiry dates alongside barcode lookup
- Web push notifications for items expiring today
- Household-created recipes and unit-aware ingredient scaling
- Refresh tokens, password reset, and end-to-end tests (Playwright)

---

Built by G. Satya Sriya as a MERN full-stack technical task, with Code0 as the AI development tool.

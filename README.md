# ShelfLife

**A shared-pantry expiry tracker for hostels and shared flats.**

In hostels and shared flats, groceries get bought twice, forgotten at the back of the fridge, or thrown out after they expire because nobody knows who owns what or what needs to be eaten tonight. **ShelfLife** tracks every item across your household's fridge, pantry shelf, and freezer, warns before items expire, lets flatmates claim near-expiry items, suggests recipes weighted toward food going off soon, and reports monthly food saved vs. wasted.

---

## Features

- **Households & Invite Codes**: Create a household (becoming `owner`) or join an existing flat with a 6-character invite code (`member`). Owners can regenerate invite codes; members can leave anytime.
- **Pantry Shelves (CRUD + Filters)**: Track items with name, quantity, unit (`pcs`, `g`, `kg`, `ml`, `l`, `pack`, `dozen`), category, storage location (`fridge`, `shelf`, `freezer`), owner, expiry date, and status (`Fresh`, `Use soon`, `Expired`, `Eaten`, `Wasted`). Search, filter, sort, and paginate.
- **Expiry Radar**: A visual day-by-day ruler (`within 3 days`, `7 days`, or `14 days`, plus optional expired items) ordered by urgency with icon + colour + text badges and variable "freshness typography".
- **Atomic Claim System**: Claim near-expiry or shared items (*"I'll eat this tonight"*) with optimistic UI and automatic rollback + conflict alert (`409 Conflict`) if two flatmates claim simultaneously. Owners can also mark items *Free for anyone* or release claims.
- **Cook With What You Have**: MongoDB aggregation pipeline ranks seeded recipes by ingredient match ratio and boosts recipes using items expiring within 3 days, showing matched, urgent, and missing ingredients.
- **Monthly Waste Report**: Single `$facet` aggregation showing items saved vs. wasted, waste rate, Recharts bar chart of waste by category, at-risk counts, and a per-member **Rescue Scoreboard**.
- **Daily Digest, Weekly Email Digest & 90-Day TTL**: `node-cron` runs daily at `00:05` (in `APP_TIMEZONE`) plus on startup to transition `Fresh -> Use soon -> Expired`, and Mondays at `08:00` to build/send a weekly household digest (via Resend when `RESEND_API_KEY` is set, or in-app preview mode). A MongoDB TTL index on `consumedAt` automatically deletes `Eaten`/`Wasted` records after 90 days.
- **Barcode Lookup (Open Food Facts)**: Enter an 8–14 digit barcode in the Add Item modal to auto-fill product name, category, quantity, and unit from the Open Food Facts API.
- **Auto-Built Shopping List**: Marking an item `Eaten` or `Wasted` automatically adds it to the household's shopping list when no active stock remains on the shelves, with manual add, sync from history, check-off, and one-click restock back to the pantry.
- **JWT Auth & Household Isolation**: `bcryptjs` password hashing, JWT authentication, Zod validation, central error handler, Helmet, CORS, and rate-limited auth endpoints.

---

## Tech Stack

- **Frontend**: React 18, Vite 6, React Router v6, Axios, Recharts, CSS Modules + Custom Properties
- **Backend**: Node.js, Express.js, Zod, JSON Web Tokens (`jsonwebtoken`), `bcryptjs`, `node-cron`, `helmet`, `cors`, `morgan`, `express-rate-limit`
- **Database**: MongoDB + Mongoose 8
- **Testing**: Jest, Supertest, `mongodb-memory-server`, Node native `node:test`

---

## Architecture

```mermaid
flowchart LR
    React["React Client (Vite :5173)"] -->|"/api/* (Axios + JWT)"| Express["Express API (:5000)"]
    Express -->|"Zod Validation & JWT Auth"| Controllers["Controllers & Services"]
    Controllers -->|"Mongoose Queries (household-scoped)"| MongoDB[("MongoDB")]
    Cron["node-cron (00:05 daily + boot)"] -->|"updateMany Fresh -> Use soon -> Expired"| MongoDB
    MongoDB -->|"TTL Index (90d on consumedAt)"| MongoDB
```

---

## Project Structure

```text
shelflife/
├── server/
│   ├── server.js                  # Entry point: DB connect, startup expiry sync, HTTP server
│   ├── .env.example
│   ├── src/
│   │   ├── app.js                 # Express app factory (exported for Supertest)
│   │   ├── constants.js           # Shared enums & TTL constants
│   │   ├── config/                # env.js, db.js
│   │   ├── models/                # User.js, Household.js, Item.js, Recipe.js
│   │   ├── validators/            # Zod schemas (auth, household, item, report, common)
│   │   ├── middleware/            # auth.js, validate.js, errorHandler.js
│   │   ├── controllers/           # Thin route handlers
│   │   ├── services/              # itemService.js, recipeService.js, reportService.js
│   │   ├── routes/                # authRoutes, householdRoutes, itemRoutes, recipeRoutes, reportRoutes
│   │   ├── jobs/                  # expiryJob.js (node-cron)
│   │   ├── seed/                  # data.js, seed.js (idempotent Flat 4B demo + 12 recipes)
│   │   └── utils/                 # AppError.js, asyncHandler.js, apiResponse.js, dates.js
│   └── tests/                     # Jest + Supertest + mongodb-memory-server suites
├── client/
│   ├── index.html
│   ├── vite.config.js             # Dev proxy /api -> http://localhost:5000
│   ├── .env.example
│   └── src/
│       ├── main.jsx
│       ├── App.jsx                # Routes & providers
│       ├── api/client.js          # Axios instance, JWT & 401 logout interceptors
│       ├── context/               # AuthContext.jsx, ToastContext.jsx
│       ├── hooks/                 # useItemActions.js (optimistic claim + 409 rollback)
│       ├── components/            # AppShell, ProtectedRoute, Shelf, ItemTile, ItemForm, Modal, RadarRuler, etc.
│       ├── pages/                 # Login, Register, Household, Dashboard, Radar, Recipes, Report, Styleguide
│       ├── styles/                # Design tokens, typography, base, app layout
│       └── utils/                 # constants.js, items.js, permissions.js, radar.js, radar.test.js
├── docs/
│   ├── code0-log.md               # Code0 development activity log
│   └── screenshots/               # App screenshots
└── README.md
```

---

## Setup & Installation

### Prerequisites
- Node.js >= 18
- MongoDB running locally (default `mongodb://127.0.0.1:27017/shelflife`) or a MongoDB Atlas URI

### 1. Clone and install dependencies

```bash
git clone <YOUR_GITHUB_REPO_URL>
cd shelflife

# Backend dependencies
cd server
npm install

# Frontend dependencies
cd ../client
npm install
```

### 2. Configure environment variables

In `server/`, copy `.env.example` to `.env`:

```bash
cp .env.example .env
```

Default values in `server/.env.example`:
- `PORT=5000`
- `MONGO_URI=mongodb://127.0.0.1:27017/shelflife`
- `JWT_SECRET=replace-with-a-long-random-string`
- `JWT_EXPIRES_IN=7d`
- `CLIENT_ORIGIN=http://localhost:5173`
- `APP_TIMEZONE=Asia/Kolkata`
- `ENABLE_CRON=true`

In `client/`, `.env.example` leaves `VITE_API_URL` blank so Vite proxies `/api` to `http://localhost:5000` in development.

---

## Running the App

1. **Seed demo data** (creates household **Flat 4B**, 3 users, 25 active items, 8 monthly history items, and 12 recipes; safe to re-run):

```bash
cd server
npm run seed
```

2. **Start the backend API** (Terminal 1):

```bash
cd server
npm run dev
```

3. **Start the React frontend** (Terminal 2):

```bash
cd client
npm run dev
```

4. Open `http://localhost:5173` in your browser.

### Demo Login Credentials (from `server/src/seed/data.js`)
- **Household**: Flat 4B (Invite code: `DEMO42`)
- **Owner**: `aarav@shelflife.dev` / `Password123!`
- **Members**: `priya@shelflife.dev` / `Password123!`, `rohan@shelflife.dev` / `Password123!`

---

## API Overview

All responses use the envelope `{ success, message, data }` (plus `errors` on validation failures).

| Method | Endpoint | Auth / Scope | Description |
| --- | --- | --- | --- |
| `GET` | `/api/health` | Public | Health check |
| `POST` | `/api/auth/register` | Public (rate-limited) | Register user, returns JWT + user |
| `POST` | `/api/auth/login` | Public (rate-limited) | Authenticate user, returns JWT + session |
| `GET` | `/api/auth/me` | JWT | Current user & household |
| `POST` | `/api/households` | JWT | Create household & 6-char invite code |
| `POST` | `/api/households/join` | JWT | Join household by invite code |
| `GET` | `/api/households/me` | JWT + Household | Household details & members |
| `POST` | `/api/households/leave` | JWT + Household | Leave household |
| `POST` | `/api/households/invite-code` | JWT + Owner | Regenerate 6-char invite code |
| `GET` | `/api/items` | JWT + Household | List items (filters, search, pagination, sort) |
| `POST` | `/api/items` | JWT + Household | Create pantry item |
| `GET` | `/api/items/expiring?days=3` | JWT + Household | Expiry radar items sorted by `expiryDate` |
| `GET` | `/api/items/barcode/:code` | JWT + Household | Open Food Facts product lookup by barcode |
| `GET` | `/api/items/:id` | JWT + Household | Get single household-scoped item |
| `PUT` | `/api/items/:id` | JWT + Owner/HH Owner | Update item |
| `DELETE` | `/api/items/:id` | JWT + Owner/HH Owner | Delete item |
| `PATCH` | `/api/items/:id/claim` | JWT + Household | Atomic claim (`{}`) or toggle shared (`{ shared }`) |
| `DELETE` | `/api/items/:id/claim` | JWT + Claimer/Owner | Release claim |
| `PATCH` | `/api/items/:id/status` | JWT + Owner/Claimer | Mark `Eaten` or `Wasted` (sets `consumedAt` + auto-adds to shopping list) |
| `GET` | `/api/recipes` | JWT | List all recipes |
| `GET` | `/api/recipes/suggestions` | JWT + Household | Ranked recipe matches weighted by expiring items |
| `GET` | `/api/reports/waste` | JWT + Household | Monthly waste report (`?month=YYYY-MM`) |
| `GET` | `/api/reports/digest` | JWT + Household | Weekly email digest preview |
| `POST` | `/api/reports/digest/send` | JWT + Household | Send weekly email digest (or preview if no API key) |
| `GET` | `/api/shopping-list` | JWT + Household | List household shopping list items |
| `POST` | `/api/shopping-list` | JWT + Household | Add manual shopping list item |
| `POST` | `/api/shopping-list/sync` | JWT + Household | Sync unstocked items from consumed history |
| `PATCH` | `/api/shopping-list/:id` | JWT + Household | Toggle checked state or quantity |
| `DELETE` | `/api/shopping-list/checked` | JWT + Household | Clear checked shopping items |
| `DELETE` | `/api/shopping-list/:id` | JWT + Household | Remove shopping item |

> **Security note on cross-household access:** Accessing an item ID belonging to a different household returns `404 Not Found` rather than `403` so the API never leaks whether an item ID exists in another household.

---

## Screenshots / Demo

Store captured screenshots in `docs/screenshots/` and link them here before final submission:

- `[TODO: Add dashboard screenshot]`
- `[TODO: Add expiry radar & claim screenshot]`
- `[TODO: Add recipe suggestions screenshot]`
- `[TODO: Add waste report screenshot]`
- `[TODO: Add 1–2 min walkthrough video/Loom link]`

---

## Testing

### Backend Integration & Unit Tests (`server/`)
Uses **Jest**, **Supertest**, and **`mongodb-memory-server`** (no external MongoDB needed to run tests):

```bash
cd server
npm test
```

Latest verified test run: **10 suites, 83 tests passing**:
- `tests/auth.test.js` — registration, duplicate email `409`, login `401` handling, `/me`
- `tests/household.test.js` — create, join by code, regenerate code, owner/member permissions, leave
- `tests/items.test.js` — Zod validation, CRUD, filtering, pagination, sorting
- `tests/barcode.test.js` — Open Food Facts barcode mapping, `404` unknown product, `400` validation, `502` upstream failure
- `tests/shopping.test.js` — auto-adding consumed items, duplicate avoidance, manual CRUD, clear checked, cross-household `404` isolation
- `tests/digest.test.js` — weekly digest aggregation, preview mode vs. Resend API delivery, scheduled job
- `tests/authorization.test.js` — cross-household `404` isolation across all item routes, lists, radar, reports
- `tests/claim.test.js` — happy-path claim, sharing, releasing, status transitions, and `Promise.all` concurrent claim race test (1x `200`, 1x `409`)
- `tests/expiry.test.js` — timezone-safe calendar date helpers (`Asia/Kolkata` vs UTC), `runExpiryUpdate` transitions
- `tests/recipes-report.test.js` — recipe ranking aggregation + urgency bonus, monthly `$facet` waste report & rescue scoreboard

### Frontend Unit Tests & Production Build (`client/`)

```bash
cd client
node --test src/utils/radar.test.js
npm run build
```

Latest verified run: **3/3 radar helper unit tests passing** and clean Vite production build (`dist/`).

---

## AI Development Experience with Code0

> **Note:** Complete `docs/code0-log.md` with your actual Code0 VS Code Extension sessions and summarize the 3–5 verified activities below before pushing to GitHub.

- **Overall workflow**: Used Code0 inside VS Code with structured `CONTEXT / TASK / CONSTRAINTS / OUTPUT` prompts, while independently verifying household scoping, date/timezone logic, atomic updates, and test failure/pass behavior.
- **What was never delegated**: Core architecture choices, security boundaries (household scoping, JWT handling, no client-supplied `owner`/`household` fields), and final manual verification.

See [docs/code0-log.md](docs/code0-log.md) for the structured activity log template.

---

## Known Limitations

- **Seeded recipe collection**: Recipes are stored as a fixed seeded catalog of 12 dishes rather than user-created recipes.
- **Expiry dates are entered manually**: Barcode lookup fills product name, category, quantity, and unit, while expiry dates are entered by hand (printed dates vary by package).
- **Email digest requires API key for live delivery**: Without `RESEND_API_KEY`, the weekly digest runs in preview mode (shown in-app on the Waste Report page); push notifications are not implemented.
- **Single-household membership**: Each user belongs to one household at a time.

---

## Future Improvements

- OCR / camera expiry-date scanning alongside barcode lookup
- Web push notifications for items expiring today
- Custom household recipe creation and unit-aware ingredient scaling

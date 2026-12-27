# StudioSpace API

Express 5 (ESM) + MongoDB backend for the StudioSpace booking platform.

## Structure

```
server/
├── index.js                 # App assembly: CORS, JSON, routes, errors, boot
├── config/
│   └── db.js                # MongoDB connection, indexes, collections()
├── middleware/
│   ├── error.js             # ApiError, notFoundHandler, errorHandler
│   └── validate.js          # field checks, pagination, assertEnv
├── controllers/
│   ├── studios.controller.js   # catalog + availability
│   ├── bookings.controller.js  # create / lookup / cancel
│   └── users.controller.js     # profile CRUD
├── routes/                  # one router per resource, mounted at /api
│   ├── index.js
│   ├── studios.routes.js
│   ├── bookings.routes.js
│   └── users.routes.js
├── data/
│   └── studios.js           # studio catalog (seed source, matches the UI)
├── scripts/
│   └── seed.mjs             # idempotent studio upsert
└── vercel.json              # production deployment config
```

## Collections

| Collection | Purpose | Key indexes |
|------------|---------|-------------|
| `user` (as `users`) | BetterAuth profiles: name, email, photo (`image`) | `email` (unique, adapter-created) |
| `studios` | studio catalog | `id` (unique), `type` |
| `bookings` | reservations | `email`, `(studioId, date)` |

Registration/login live in **BetterAuth** (Next.js side: email/password + Google);
this API never writes the `user` collection except profile updates via `/api/users/me`.

## Auth flow (BetterAuth → JWT → HTTPOnly cookie)

1. Browser signs in at `/login` or `/register` (or Google) → BetterAuth sets its
   httpOnly session cookie (database-backed, 7 days).
2. The client calls `POST /api/token` → Next verifies the session server-side and
   mints a 12h JWT (shared `JWT_SECRET`) into the **HTTPOnly** `studiospace_token`
   cookie. Page JS can never read it.
3. Every API request carries that cookie (same-origin via Next rewrites, or
   `credentials: 'include'` cross-origin). `middleware/auth.js` verifies the
   signature, then **re-reads the user from MongoDB** — request-body identity
   fields are never trusted.
4. `proxy.js` keeps private pages (`/bookings`) working across refreshes: valid
   JWT → render; session but no JWT → re-mint via `/api/token?next=…`; neither →
   `/login?next=…`.

## Setup

```bash
cd server
cp .env.example .env    # then edit MONGODB_URI / CLIENT_URL
npm install
npm run seed            # load the 6 studios
npm run dev             # node --watch index.js  (port 5000)
```

## Environment variables

| Name | Required | Purpose |
|------|----------|---------|
| `MONGODB_URI` | ✅ | MongoDB connection string |
| `MONGODB_DB_NAME` | no | database name (default `studiospace`) |
| `JWT_SECRET` | ✅ | shared with the Next.js client's `.env.local` |
| `CLIENT_URL` | no | comma-separated CORS allow-list (credentialed) |
| `PORT` | no | default `5000` |
| `NODE_ENV` | no | `production` enables strict CORS + trust proxy |

## API

All `/api/bookings` and `/api/users` routes require the HTTPOnly JWT
(`studiospace_token`) or an `Authorization: Bearer` token — see Auth flow above.

```
GET    /health
GET    /api                              endpoint index

GET    /api/studios                      list (?type=&q=&sort=&page=&limit=)
GET    /api/studios/:id                  one studio by slug
GET    /api/studios/:id/availability     ?date=YYYY-MM-DD → hourly slots

POST   /api/bookings                     [auth] {studioId, date, startTime, hours}
                                          name/email taken from the session, not the body
GET    /api/bookings                     [auth] always scoped to your own email
GET    /api/bookings/:id                 [auth, owner only]
PATCH  /api/bookings/:id/cancel          [auth, owner only — no body]

GET    /api/users/me                     [auth] fresh profile from MongoDB
PATCH  /api/users/me                     [auth] {name?, image?} — email/id not writable
```

Responses use a consistent envelope: `{ success, message?, … }`.
Errors: `{ success: false, message }` with the right HTTP status
(400 validation · 401 unauthenticated · 403 CORS/not owner · 404 missing ·
409 conflict · 422 booking rules · 500 unexpected).

### Booking rules (ported from the frontend)

- duration: integer **1–12 hours**, whole-hour start times
- the range must fit inside the studio's open/close hours
- every requested hour must be free → otherwise **409** naming the taken slot
- price is snapshotted from the studio at booking time; `status` starts `confirmed`

## Scripts

| Command | What it does |
|---------|--------------|
| `npm run dev` | restart on file changes |
| `npm start` | production boot (`node index.js`) |
| `npm run seed` | upsert studio catalog (idempotent) |

## Production

1. Set `NODE_ENV=production`, a real `MONGODB_URI`, and your deployed
   client origin in `CLIENT_URL` (loopback bypass turns off automatically).
2. `vercel.json` mounts `index.js` as a service — or run anywhere Node runs:
   `npm ci && npm start`. Graceful `SIGINT`/`SIGTERM` shutdown drains
   requests and closes the MongoDB pool.

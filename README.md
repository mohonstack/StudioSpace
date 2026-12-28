# StudioSpace

StudioSpace is a marketplace for finding and booking creative workspaces by the hour. Hosts can publish and manage studios; creators can browse studios, request bookings, save a wishlist, and download a receipt after a booking is confirmed.

## Project status

| Item | Current value |
| --- | --- |
| Live frontend URL | Not deployed or configured in this repository yet |
| API URL | Configure the deployed Express origin as `EXPRESS_API_URL` |
| Examiner account | Not provisioned; see [Examiner access](#examiner-access) |

The local environment points to localhost. Do not present a guessed Vercel or Render URL as the live site.

## Features

- Public studio catalog with category, search, and sorting controls.
- Studio pages with galleries, amenities, host information, reviews, and hourly availability.
- Host studio creation, editing, deletion, and owner-scoped listings.
- Email/password accounts and optional Google sign-in through Better Auth.
- MongoDB-backed sessions and a signed, HTTPOnly API JWT cookie.
- Hourly booking requests, owner-scoped booking management, pending-request cancellation, and conflict protection for simultaneous bookings.
- Confirmed booking receipts downloaded as PDFs.
- Private saved-studio wishlist persisted on the user’s MongoDB profile.
- Persisted global light/dark appearance preference, loading states, responsive layouts, empty states, confirmation dialogs, and Sonner notifications.
- Authenticated image upload through an ImgBB server-side proxy (optional configuration).

## Technology

- Next.js 16 App Router and React 19
- Tailwind CSS 4
- Express 5 API and MongoDB Node.js driver
- MongoDB Atlas or a local MongoDB server
- Better Auth with the MongoDB adapter
- `jsonwebtoken` for the HTTPOnly API token
- Sonner for notifications
- ImgBB for optional studio image hosting

## Repository layout

```text
src/app/        Next.js routes, layouts, and route handlers
src/components/ Interactive UI and shared components
src/lib/        Auth, API clients, validation, and wishlist state
server/         Express API, MongoDB access, controllers, and seed data
render.yaml     Render Blueprint for the Express API
```

## Local setup

### Requirements

- Node.js 20.9 or newer
- npm
- MongoDB running locally or a MongoDB Atlas connection string

### Configure the Next.js app

```powershell
npm ci
Copy-Item .env.example .env.local
```

Edit `.env.local` and set `MONGODB_URI`, `BETTER_AUTH_SECRET`, and `JWT_SECRET`. Use long, independently generated secrets. Keep the root and server `MONGODB_URI` and `MONGODB_DB_NAME` values aligned, and use the same `JWT_SECRET` in both apps.

Google sign-in is optional. Add both `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET` to enable its button. For local development, register this Google authorized redirect URI:

```text
http://localhost:3000/api/auth/callback/google
```

### Configure and run the API

In a second terminal:

```powershell
Copy-Item server/.env.example server/.env
Set-Location server
npm ci
npm run seed
npm run dev
```

Set `MONGODB_URI`, `MONGODB_DB_NAME`, and `JWT_SECRET` in `server/.env`. `CLIENT_URL` should include the local Next.js origin. The API listens on port `5000` by default and exposes `/health`.

### Run the frontend

In a third terminal from the repository root:

```powershell
npm run dev
```

Open the origin printed by Next.js. The defaults use port `3000`; if Next selects another port, it is listed in `BETTER_AUTH_TRUSTED_ORIGINS` and the development CORS loopback allowance accepts it.

## Environment variables

| Variable | App | Required | Purpose |
| --- | --- | --- | --- |
| `MONGODB_URI` | Both | Yes | Connection to the shared MongoDB database |
| `MONGODB_DB_NAME` | Both | No | Database name; defaults to `studiospace` |
| `BETTER_AUTH_SECRET` | Next.js | Yes in production | Signs Better Auth sessions |
| `BETTER_AUTH_URL` | Next.js | Yes in production | Canonical frontend origin |
| `BETTER_AUTH_TRUSTED_ORIGINS` | Next.js | Yes in production | Comma-separated allowed auth origins |
| `JWT_SECRET` | Both | Yes | Must match; signs and verifies API JWTs |
| `EXPRESS_API_URL` | Next.js | Yes in production | Deployed Express API origin, without a trailing slash |
| `GOOGLE_CLIENT_ID` | Next.js | Optional | Enables Google sign-in when paired with its secret |
| `GOOGLE_CLIENT_SECRET` | Next.js | Optional | Google OAuth secret |
| `IMGBB_API_KEY` | Next.js | Optional | Enables authenticated studio image uploads |
| `CLIENT_URL` | Express | Yes in production | Comma-separated exact frontend origins allowed by CORS |
| `PORT` | Express | No | API port; hosting platforms usually provide it |
| `COOKIE_SAMESITE` | Next.js | No | Cookie policy; defaults to `lax` |
| `COOKIE_SECURE` | Next.js | No | Overrides the secure-cookie default; production HTTPS defaults to secure |

Never use a `NEXT_PUBLIC_` prefix for secrets. The API JWT is stored in the `studiospace_token` HTTPOnly cookie and is not readable by browser JavaScript.

## Routes

| Route | Access | Description |
| --- | --- | --- |
| `/` | Public | Home and featured studios |
| `/studios` | Public | Search and browse the catalog |
| `/studios/[id]` | Public | Studio details, reviews, and booking entry point |
| `/login` | Public | Email/password and configured Google sign-in |
| `/register` | Public | Create an account |
| `/dashboard` | Signed in | Account overview |
| `/add-studio` | Signed in | Create a studio listing |
| `/my-listings` | Signed in | Edit and delete owned studios |
| `/studios/edit/[id]` | Signed in, owner | Edit an owned studio |
| `/my-bookings` | Signed in | Review, filter, cancel pending, and download confirmed receipts |
| `/bookings` | Signed in | Booking management compatibility route |
| `/wishlist` | Signed in | Saved studios |

Unknown paths show a custom 404. Private pages verify the Better Auth session; API mutations independently verify the HTTPOnly JWT and enforce ownership in Express.

## Data and booking safety

MongoDB stores Better Auth users/sessions, studio listings, and bookings. Studio changes and booking records survive server restarts. Wishlist IDs are stored on the authenticated user document.

Booking creation checks existing active reservations and also inserts a `reservedHours` array protected by a MongoDB unique multikey index on studio, date, and hour. This index is the cross-instance guard against two concurrent requests claiming the same hour. Cancelling a pending booking removes its reserved hours.

When deploying this change to a database that already has bookings, the API creates the new index during startup. Existing bookings without `reservedHours` remain protected by the availability query; bookings created by the updated API use the index-backed guard.

Booking requests currently remain `Pending` and can be cancelled by the guest. There is no host-side confirmation action yet, so the confirmed-only PDF receipt endpoint has no in-product path to reach `Confirmed` status until that workflow is added.

## Production deployment

The recommended split is Next.js on Vercel and the Express API on Render. The repository includes `render.yaml` with the API root directory, start command, and `/health` health check. The frontend calls the API through Next rewrites, so browser API requests stay on the frontend origin.

### Render API

1. Connect this repository to Render as a Blueprint and apply `render.yaml`.
2. Set the prompted `MONGODB_URI`, `JWT_SECRET`, and `CLIENT_URL` values. Set `CLIENT_URL` to the exact production frontend origin, such as `https://your-real-domain.vercel.app`.
3. Keep `MONGODB_DB_NAME=studiospace` unless the frontend uses another database name.
4. Confirm the service passes its `/health` check and note its `https://…onrender.com` origin.
5. Seed the catalog once against the production database by running `npm run seed` from the `server/` directory with the production MongoDB environment values.

### Vercel frontend

1. Import the repository as a Next.js project with the repository root as its Root Directory.
2. Set `MONGODB_URI`, `MONGODB_DB_NAME`, `BETTER_AUTH_SECRET`, `BETTER_AUTH_URL`, `BETTER_AUTH_TRUSTED_ORIGINS`, and `JWT_SECRET` in the Vercel Production environment.
3. Set `EXPRESS_API_URL` to the Render API origin. Add `IMGBB_API_KEY` only if uploads are required.
4. If enabling Google, set both Google variables and add `https://your-real-domain/api/auth/callback/google` as an authorized redirect URI in Google Cloud Console. Add the canonical domain to Better Auth trusted origins.
5. Deploy and verify the frontend, `/health` on the API, sign-in, image upload if enabled, a studio reload, and a booking reload.

The Express API can instead be deployed as a separate Vercel project using `server/` as its Root Directory and the included `server/vercel.json`. Set the same API environment values and point the frontend’s `EXPRESS_API_URL` at that deployment. Vercel Services are currently a beta platform option; the Render Blueprint is the other supported deployment path.

## Examiner access

No deployed frontend URL or examiner account is configured in this checkout. The ignored local environment contains no non-local frontend origin, and no examiner credentials were supplied or provisioned. Creating a working examiner account requires a deployed database and an explicit account owner/password. Do not use guessed credentials.

After deployment, register an examiner account through `/register`, verify it can sign in, then add the actual temporary credentials here through the institution’s approved credential-sharing process. Do not commit a production password to a public repository.

## Manual smoke checklist

- Open and hard-refresh each public and private route; verify private routes preserve their `next` path when redirecting to login.
- Register, sign in, refresh a private page, and sign out. Verify the session survives reload and the API token is not readable from page JavaScript.
- Test Google only after both OAuth secrets and the exact callback URI are configured.
- Create, edit, and delete a studio as its owner. Try editing a different user’s studio and confirm the API rejects it.
- Submit overlapping booking requests from two sessions at the same time; one request should receive a conflict. Cancel a pending request and confirm its slot is available again.
- Confirm a booking, download its PDF, and verify pending or cancelled bookings cannot download a receipt.
- Save and remove a studio, reload `/wishlist`, and verify the saved state persists.
- Check light/dark switching, reload persistence, and narrow mobile/tablet layouts.

## Scripts

| Command | Directory | Purpose |
| --- | --- | --- |
| `npm run dev` | Root | Start Next.js development server |
| `npm run build` | Root | Build the frontend for production |
| `npm start` | Root | Start the built Next.js app |
| `npm run lint` | Root | Run ESLint |
| `npm run dev` | `server/` | Start Express with Node watch mode |
| `npm start` | `server/` | Start the Express API |
| `npm run seed` | `server/` | Idempotently seed the six studio examples |

/**
 * ===========================================================================
 * StudioSpace API — application entry point.
 * ===========================================================================
 *
 * Express 5 (ESM) + MongoDB. The app is assembled here; logic lives in
 * modules:
 *
 *   config/db.js            MongoDB connection, indexes, collections()
 *   middleware/error.js     ApiError, notFoundHandler, errorHandler
 *   middleware/validate.js  field checks, pagination, assertEnv
 *   data/studios.js         studio catalog (seed source)
 *   controllers/*.js        One file per resource
 *   routes/*.js             Router wiring (order matters: static before /:id)
 *
 * Run:  npm start       → node index.js
 * Dev:  npm run dev     → node --watch index.js
 * Seed: npm run seed    → upsert the studio catalog into MongoDB
 *
 * Deployment: vercel.json mounts this file as a service (see README.md).
 */
import "dotenv/config";
import express from "express";
import cors from "cors";
import { ApiError, notFoundHandler, errorHandler } from "./middleware/error.js";
import { assertEnv } from "./middleware/validate.js";
import { connectDB, closeDB } from "./config/db.js";
import apiRoutes from "./routes/index.js";

const app = express();

/* ---- CORS: allow-list from environment variables ------------------------- *
 * CLIENT_URL is a comma separated list of permitted client origins.
 * No Origin header = server-to-server / curl → allowed.
 *   credentials: true — the browser sends the HTTPOnly `studiospace_token`
 *   cookie on cross-origin API calls; the browser only attaches it when the
 *   fetch opts in with credentials, and only this allow-listed origin gets
 *   Access-Control-Allow-Credentials back.
 *
 * Outside production, any loopback origin (http://localhost:<any port>,
 * http://127.0.0.1:<any port>, http://[::1]<any port>) is allowed too: Next
 * picks 3001/3002… when 3000 is already taken by another dev server, and a
 * stale CLIENT_URL then turns every browser call into a CORS 403 that the
 * client can only surface as "Failed to fetch". Production stays strict. */
const allowedOrigins = (process.env.CLIENT_URL || "http://localhost:3000")
  .split(",")
  .map((origin) => origin.trim())
  .filter(Boolean);

const allowLoopbackDev = process.env.NODE_ENV !== "production";

function isLoopbackOrigin(origin) {
  try {
    const url = new URL(origin);
    return (
      (url.protocol === "http:" || url.protocol === "https:") &&
      ["localhost", "127.0.0.1", "[::1]"].includes(url.hostname)
    );
  } catch {
    return false;
  }
}

app.use(
  cors({
    origin(origin, callback) {
      if (!origin || allowedOrigins.includes(origin))
        return callback(null, true);
      if (allowLoopbackDev && isLoopbackOrigin(origin))
        return callback(null, true);
      callback(new ApiError(403, `Origin ${origin} is not allowed by CORS`));
    },
    methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allowedHeaders: ["Content-Type", "Authorization"],
    credentials: true,
  }),
);

/* ---- Production hardening ------------------------------------------------ *
 * trust proxy: trust X-Forwarded-* from the platform (Vercel/Render/nginx)
 * so req.ip and secure-cookie logic behave correctly behind the proxy. */
if (process.env.NODE_ENV === "production") {
  app.set("trust proxy", 1);
}

/* ---- Lightweight access log (skipped in production noise-wise? no — keep  *
 * one line per request; it is what you want in a container log). ---------- */
app.use((req, res, next) => {
  const start = Date.now();
  res.on("finish", () => {
    console.log(
      `${req.method} ${req.originalUrl} -> ${res.statusCode} (${Date.now() - start}ms)`,
    );
  });
  next();
});

/* ---- JSON body parsing (100kb is plenty for booking payloads) ----------- */
app.use(express.json({ limit: "100kb" }));

/* ---- System routes -------------------------------------------------------- */
app.get("/health", (req, res) => {
  res.json({
    success: true,
    service: "studiospace-server",
    uptime: process.uptime(),
    env: process.env.NODE_ENV || "development",
  });
});

// So GET / on the deployed domain isn't a 404.
app.get("/", (req, res) => {
  res.json({
    success: true,
    message: "StudioSpace API is running.",
    endpoints: { health: "/health", api: "/api" },
  });
});

app.get("/api", (req, res) => {
  res.json({
    success: true,
    message: "StudioSpace API",
    docs: [
      "GET  /health",
      "GET  /api/studios?type=&q=&sort=rating|newest|price-asc|price-desc|reviews&page=&limit=",
      "GET  /api/studios/mine                                 [auth, own]",
      "POST /api/studios                                      [auth]",
      "GET  /api/studios/:id",
      "PUT  /api/studios/:id                                  [auth, owner]",
      "PATCH /api/studios/:id                                 [auth, owner]",
      "DELETE /api/studios/:id                                [auth, owner]",
      "GET  /api/studios/:id/availability?date=YYYY-MM-DD",
      "GET  /api/studios/:id/reviews",
      "POST /api/studios/:id/reviews                         [auth]",
      "DELETE /api/studios/:id/reviews/:reviewId              [auth, author]",
      "POST /api/bookings {studioId, date, startTime, hours}   [auth]",
      "GET  /api/bookings                                     [auth, own]",
      "GET  /api/bookings/:id                                 [auth, owner]",
      "PATCH /api/bookings/:id/cancel                         [auth, owner]",
      "GET  /api/users/me                                     [auth]",
      "PATCH /api/users/me {name?, image?}                    [auth]",
      // [auth] = HTTPOnly JWT cookie (studiospace_token) or Bearer token;
      // identity always re-read from MongoDB, never from the request body.
    ],
  });
});

/* ---- Resource routes ------------------------------------------------------ */
app.use("/api", apiRoutes);

/* ---- Fallbacks: JSON 404 + central error handler -------------------------- */
app.use(notFoundHandler);
app.use(errorHandler);

/* ---- Boot: validate env → connect → listen ------------------------------- */
const port = process.env.PORT || 5000;

async function boot() {
  assertEnv("MONGODB_URI", "JWT_SECRET");
  if (
    process.env.NODE_ENV === "production" &&
    !(process.env.CLIENT_URL || "").split(",").some((origin) => origin.trim())
  ) {
    throw new Error("CLIENT_URL must contain at least one allowed production origin.");
  }
  await connectDB();
  const server = app.listen(port, () => {
    console.log(
      `StudioSpace API listening on http://localhost:${port} ` +
        `(${process.env.NODE_ENV || "development"})`,
    );
  });

  // Graceful shutdown for production: stop accepting connections, drain in
  // flight requests, then close the MongoDB pool.
  const shutdown = (signal) => {
    console.log(`${signal} received — shutting down gracefully…`);
    server.close(async () => {
      await closeDB().catch(() => {});
      process.exit(0);
    });
    // Failsafe: don't hang forever on a stuck connection.
    setTimeout(() => process.exit(1), 10_000).unref();
  };
  process.on("SIGINT", () => shutdown("SIGINT"));
  process.on("SIGTERM", () => shutdown("SIGTERM"));
}

boot().catch((err) => {
  console.error("Failed to start server:", err.message);
  process.exit(1);
});

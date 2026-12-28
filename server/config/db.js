/**
 * ===========================================================================
 * MongoDB connection + application collection accessors.
 * ===========================================================================
 *
 * Exactly three collections, as the assignment requires:
 *   users      — BetterAuth's `user` collection (name, email, image, …);
 *                the auth client owns writes; this API only reads the
 *                profile and updates name/image through /api/users/me
 *   studios    — the studio catalog (unique id)
 *   bookings   — reservations (lookup by email, studio + date)
 *
 * All credentials come from environment variables (MONGODB_URI,
 * MONGODB_DB_NAME) — nothing is hardcoded here.
 *
 * connectDB() is idempotent: the server, the seed script and any future
 * worker can all call it safely.
 */
import { MongoClient } from "mongodb";
import { setServers } from "node:dns";
import { resolveSrv } from "node:dns/promises";

let client = null;
let db = null;

/**
 * Self-heal the DNS resolver before the first SRV lookup.
 *
 * Node's c-ares uses the machine's resolver, which on some setups is a local
 * proxy (127.0.0.1) that is not always running — MongoDB `mongodb+srv://`
 * lookups then fail with `querySrv ECONNREFUSED` while browsers (which use
 * the OS resolver) work fine. On such infrastructure failures we switch to a
 * list of public resolvers and verify with a bounded retry loop (local DNS
 * can flap when a VPN/proxy tool toggles, so a single re-probe is not
 * enough). Healthy machines pass the first probe and pay nothing; hosts
 * where every resolver is down proceed anyway (the driver succeeds once the
 * network recovers, servers stay public). Plain `mongodb://` URIs use the
 * OS resolver and are skipped.
 */
// 1.1.1.1 leads: some networks drop SRV queries to 8.8.8.8, and c-ares
// aborts a lookup on ECONNREFUSED instead of falling through to the next
// server — so the first entry decides whether the whole list works.
const PUBLIC_DNS = ["1.1.1.1", "8.8.8.8", "8.8.4.4", "9.9.9.9"];
const RETRYABLE = ["ECONNREFUSED", "ETIME", "ETIMEDOUT", "EAI_AGAIN"];
const SWITCHABLE = ["ECONNREFUSED", "ETIME", "ETIMEDOUT"];

async function ensureSrvResolvable(uri) {
  if (!uri.startsWith("mongodb+srv://")) return;
  const host = uri.match(/^\+?mongodb(?:\+srv)?:\/\/(?:[^@/]*@)?([^/?]+)/)?.[1];
  if (!host) return;
  const srvHost = `_mongodb._tcp.${host}`;
  let switches = 0;

  for (let attempt = 1; attempt <= 3; attempt++) {
    try {
      await resolveSrv(srvHost);
      if (switches > 0) {
        console.warn("Local DNS resolver unreachable — using public resolvers.");
      }
      return;
    } catch (err) {
      if (!err || !RETRYABLE.includes(err.code)) return; // real config error
      if (SWITCHABLE.includes(err.code)) {
        // Rotate the list per retry so one blocked resolver (e.g. a network
        // dropping 8.8.8.8 SRV queries) cannot poison every attempt.
        const shift = switches++ % PUBLIC_DNS.length;
        setServers([...PUBLIC_DNS.slice(shift), ...PUBLIC_DNS.slice(0, shift)]);
      }
      if (attempt < 3) {
        await new Promise((r) => setTimeout(r, 400 * attempt));
      }
    }
  }
}

/**
 * Opens the connection (idempotent) and ensures the indexes the booking
 * flow needs:
 *   - users.email             -> unique (BetterAuth's `user` collection;
 *                                created only if the adapter hasn't already)
 *   - studios.id              -> unique (stable public id, e.g. "echo-chamber")
 *   - bookings.email          -> "my bookings" lookup
 *   - bookings.(studioId,date) -> availability queries per day
 */
async function connectDB() {
  if (db) return db;

  const uri = process.env.MONGODB_URI;
  if (!uri) {
    throw new Error("MONGODB_URI is not set. Add it to the server .env file.");
  }

  await ensureSrvResolvable(uri);

  // Brief connect retry: the resolver may be healthy while the network
  // flaps for a moment (VPN/proxy toggling). Only transient errors are
  // retried — a bad URI/auth failure fails fast.
  let lastErr = null;
  for (let attempt = 1; attempt <= 3; attempt++) {
    try {
      client = new MongoClient(uri);
      await client.connect();
      lastErr = null;
      break;
    } catch (err) {
      lastErr = err;
      if (!err || !RETRYABLE.includes(err.code)) throw err;
      if (attempt < 3) await new Promise((r) => setTimeout(r, 500 * attempt));
    }
  }
  if (lastErr) throw lastErr;

  db = client.db(process.env.MONGODB_DB_NAME || "studiospace");

  // BetterAuth owns the `user` collection and normally already enforces a
  // unique email. Creating the same key under a different name throws, so
  // check first and only create it when it is genuinely missing.
  // NamespaceNotFound (code 26) = the collection doesn't exist yet: the
  // BetterAuth adapter creates it — and its unique email index — on the
  // first auth request, so there is nothing to check this early.
  try {
    const userEmailIndexes = await db.collection("user").indexes();
    if (!userEmailIndexes.some((idx) => idx.key && idx.key.email === 1)) {
      await db.collection("user").createIndex({ email: 1 }, { unique: true });
    }
  } catch (err) {
    if (err?.code !== 26 && err?.codeName !== "NamespaceNotFound") throw err;
  }
  // `id` is the public slug ("echo-chamber"). Drop the stale unique `slug`
  // index from an earlier revision: it indexed a field that never existed,
  // so every document stored null and the second insert failed with E11000.
  const studioIndexes = await db.collection("studios").indexes();
  if (studioIndexes.some((idx) => idx.name === "slug_1")) {
    await db.collection("studios").dropIndex("slug_1");
  }
  await db.collection("studios").createIndex({ id: 1 }, { unique: true });
  await db.collection("studios").createIndex({ type: 1, rating: -1 });
  await db.collection("studios").createIndex({ hostEmail: 1, createdAt: -1 });
  await db.collection("bookings").createIndex({ email: 1, date: -1 });
  await db.collection("bookings").createIndex({ userId: 1, createdAt: -1 });
  await db.collection("bookings").createIndex({ studioId: 1, date: 1 });
  // One booking document indexes every reserved hour. The partial unique
  // multikey index is the cross-instance guard against concurrent overlaps.
  await db.collection("bookings").createIndex(
    { studioId: 1, date: 1, reservedHours: 1 },
    {
      unique: true,
      name: "unique_booking_hour_slots",
      partialFilterExpression: { reservedHours: { $exists: true } },
    },
  );

  console.log("MongoDB connected:", db.databaseName);
  return db;
}

function getDB() {
  if (!db)
    throw new Error("MongoDB is not connected yet. Call connectDB() first.");
  return db;
}

/** The three application collections, named as the assignment requires. */
function collections() {
  const database = getDB();
  return {
    // BetterAuth writes this collection (registration, Google login,
    // sessions); we only read profile fields and update name/image.
    users: database.collection("user"),
    studios: database.collection("studios"),
    bookings: database.collection("bookings"),
  };
}

/** Closes the connection gracefully (used by the shutdown handler). */
async function closeDB() {
  if (client) {
    await client.close();
    client = null;
    db = null;
  }
}

export { connectDB, getDB, collections, closeDB };

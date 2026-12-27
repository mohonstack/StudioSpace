/**
 * BetterAuth server configuration (MongoDB adapter).
 *
 * Identity model — never trusted from the frontend:
 *   - registration/login happen ONLY here (email/password or Google);
 *     BetterAuth verifies credentials and writes name/email/image to the
 *     `user` collection — the same collection the Express API reads as its
 *     `users` collection (see server/config/db.js)
 *   - the stored profile is name + email + photo (`image`), default BetterAuth
 *     fields; Google supplies `image` automatically
 *   - the Express API never accepts identity fields from request bodies —
 *     it re-reads the user from MongoDB on every request
 *
 * Session persistence: database sessions (`session` collection) + httpOnly
 * cookies, refreshed by `updateAge`, cached briefly by `cookieCache` so a
 * page refresh never bounces a logged-in user.
 */
import { betterAuth } from "better-auth"
import { MongoClient } from "mongodb"
import { mongodbAdapter } from "@better-auth/mongo-adapter"
import { ensureSrvResolvable } from "./dns-fix"

// Backup self-heal: runs at module load (the context where switching
// resolvers takes effect for this process).
await ensureSrvResolvable(process.env.MONGODB_URI || "")

const client = new MongoClient(process.env.MONGODB_URI)
// DB name from env — same database the Express API uses (never hardcoded).
const db = client.db(process.env.MONGODB_DB_NAME || "studiospace")

/**
 * Extra origins BetterAuth may receive requests from (production domain,
 * preview deploys). Comma separated in .env — never hardcoded.
 */
const trustedOrigins = (process.env.BETTER_AUTH_TRUSTED_ORIGINS ?? "")
  .split(",")
  .map((origin) => origin.trim())
  .filter(Boolean)

// Google is only registered when both credentials exist — a half-configured
// provider would otherwise throw at sign-in time.
const google =
  process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET
    ? {
        google: {
          clientId: process.env.GOOGLE_CLIENT_ID,
          clientSecret: process.env.GOOGLE_CLIENT_SECRET,
        },
      }
    : {}

export const auth = betterAuth({
  baseURL: process.env.BETTER_AUTH_URL || "http://localhost:3001",
  secret: process.env.BETTER_AUTH_SECRET,
  emailAndPassword: {
    enabled: true,
    minPasswordLength: 6,
  },
  socialProviders: google,
  user: {
    // name, email and image (photo) are BetterAuth's default stored fields —
    // Google sign-in fills image automatically; the register form sets name.
    modelName: "user",
  },
  session: {
    expiresIn: 60 * 60 * 24 * 7, // 7 days
    updateAge: 60 * 60 * 24, // refresh the cookie once a day while active
    cookieCache: {
      enabled: true,
      maxAge: 60 * 5, // serve repeated requests from a 5-min cookie cache
    },
  },
  // Secure session cookies: https-only in production, plain http on localhost
  // (browsers reject Secure cookies on http://localhost otherwise).
  useSecureCookies: process.env.NODE_ENV === "production",
  trustedOrigins: [
    ...new Set([...trustedOrigins, process.env.BETTER_AUTH_URL].filter(Boolean)),
  ],
  database: mongodbAdapter(db, { client }),
})

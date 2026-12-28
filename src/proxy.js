/**
 * Proxy (Next 16's middleware) — protects private routes BEFORE render.
 *
 * Flow for `/bookings` (and anything added to PRIVATE_PATHS):
 *   1. valid JWT cookie (HTTPOnly, signed with JWT_SECRET)  → pass through
 *   2. JWT missing/expired BUT BetterAuth session cookie present
 *      → redirect to /api/token?next=… which re-mints the JWT server-side
 *        from the verified session and sends the user back — so refreshing
 *        a private route NEVER logs an authenticated user out
 *   3. neither cookie → /login?next=…
 *
 * The JWT is verified here with Web Crypto (edge-safe, no dependencies).
 * This gate is UX only: the Express API independently verifies the JWT
 * signature and re-reads the user from MongoDB on every request — identity
 * is never taken from the client.
 */
import { NextResponse } from "next/server"

const JWT_COOKIE = "studiospace_token"
const SESSION_COOKIES = [
  "better-auth.session_token",
  "__Secure-better-auth.session_token",
]

/** Routes that require a signed-in user. */
const PRIVATE_PATHS = [
  "/bookings",
  "/dashboard",
  "/wishlist",
  "/my-bookings",
  "/add-studio",
  "/my-listings",
  "/studios/edit",
]

function isPrivate(pathname) {
  return PRIVATE_PATHS.some(
    (p) => pathname === p || pathname.startsWith(`${p}/`),
  )
}

/** Minimal cookie header parsing (no extra dependency). */
function getCookie(request, name) {
  const header = request.headers.get("cookie")
  if (!header) return null
  for (const part of header.split(";")) {
    const eq = part.indexOf("=")
    if (eq === -1) continue
    if (part.slice(0, eq).trim() === name) {
      try {
        return decodeURIComponent(part.slice(eq + 1).trim())
      } catch {
        return part.slice(eq + 1).trim()
      }
    }
  }
  return null
}

/** Base64URL decode helper (adds required padding). */
function decodeBase64Url(segment) {
  const padded = segment
    .replace(/-/g, "+")
    .replace(/_/g, "/")
    .padEnd(Math.ceil(segment.length / 4) * 4, "=")
  return atob(padded)
}

/** HS256 verification with Web Crypto — signature + expiry checked. */
async function verifyJwt(token) {
  const secret = process.env.JWT_SECRET
  if (!secret || typeof token !== "string") return null
  const parts = token.split(".")
  if (parts.length !== 3) return null

  try {
    const header = JSON.parse(decodeBase64Url(parts[0]))
    if (header?.alg !== "HS256") return null

    const key = await crypto.subtle.importKey(
      "raw",
      new TextEncoder().encode(secret),
      { name: "HMAC", hash: "SHA-256" },
      false,
      ["verify"],
    )
    const signed = `${parts[0]}.${parts[1]}`
    const sigRaw = decodeBase64Url(parts[2])
    const signature = Uint8Array.from(sigRaw, (c) => c.charCodeAt(0))
    const valid = await crypto.subtle.verify(
      "HMAC",
      key,
      signature,
      new TextEncoder().encode(signed),
    )
    if (!valid) return null

    const payload = JSON.parse(decodeBase64Url(parts[1]))
    if (typeof payload.exp === "number" && payload.exp <= Date.now() / 1000) {
      return null
    }
    if (typeof payload.email !== "string" || !payload.email.trim()) {
      return null
    }
    return payload
  } catch {
    return null
  }
}

export default async function proxy(request) {
  const { pathname, search } = request.nextUrl
  if (!isPrivate(pathname)) return

  // 1. Valid JWT → fully authenticated, let the page render.
  const jwt = getCookie(request, JWT_COOKIE)
  if (jwt && (await verifyJwt(jwt))) return

  // 2. Session still alive (httpOnly, database-backed) → refresh the JWT
  //    instead of logging the user out. Check both dev and HTTPS __Secure- names.
  if (SESSION_COOKIES.some((name) => Boolean(getCookie(request, name)))) {
    const next = encodeURIComponent(`${pathname}${search}`)
    return NextResponse.redirect(new URL(`/api/token?next=${next}`, request.url))
  }

  // 3. Not signed in at all → login, preserving the destination.
  const next = encodeURIComponent(`${pathname}${search}`)
  return NextResponse.redirect(new URL(`/login?next=${next}`, request.url))
}

export const config = {
  matcher: [
    "/bookings/:path*",
    "/dashboard/:path*",
    "/wishlist/:path*",
    "/my-bookings/:path*",
    "/add-studio/:path*",
    "/my-listings/:path*",
    "/studios/edit/:path*",
  ],
}

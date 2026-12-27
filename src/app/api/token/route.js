/**
 * JWT <-> BetterAuth bridge.
 *
 *   POST   /api/token          mint a JWT for the current session (JSON)
 *   GET    /api/token?next=…   mint then redirect back (used by proxy.js)
 *   DELETE /api/token          clear the JWT cookie (sign-out)
 *
 * Security model:
 *   - the JWT payload is built ONLY from the server-verified BetterAuth
 *     session (`auth.api.getSession`) — never from anything the browser
 *     sends; the browser never sees JWT_SECRET
 *   - the token travels exclusively in an HTTPOnly cookie (`studiospace_token`),
 *     so page JS cannot read or exfiltrate it; the Express API verifies the
 *     signature and re-reads the user from MongoDB on every request
 *   - 12h lifetime: long enough to browse, short enough to rotate quickly
 */
import { NextResponse } from "next/server"
import { headers, cookies } from "next/headers"
import jwt from "jsonwebtoken"

import { auth } from "@/lib/auth"

const COOKIE_NAME = "studiospace_token"
const EXPIRES_IN_SECONDS = 60 * 60 * 12 // 12 hours

function getCookieOptions(maxAge = EXPIRES_IN_SECONDS) {
  const isProd = process.env.NODE_ENV === "production"
  // Allow explicit cross-site deploys (COOKIE_SAMESITE=none requires HTTPS Secure).
  const sameSite =
    isProd && process.env.COOKIE_SAMESITE === "none" ? "none" : "lax"
  const secure =
    process.env.COOKIE_SECURE === "true"
      ? true
      : process.env.COOKIE_SECURE === "false"
        ? false
        : isProd
  return {
    httpOnly: true,
    secure: sameSite === "none" ? true : secure,
    sameSite,
    path: "/",
    maxAge,
  }
}

/** Builds the signed token from the verified session (never from input). */
async function mintToken() {
  const session = await auth.api.getSession({ headers: await headers() })
  if (!session?.user) return null

  const secret = process.env.JWT_SECRET
  if (!secret) throw new Error("JWT_SECRET is not configured.")

  const { user } = session
  const token = jwt.sign(
    {
      sub: user.id, // BetterAuth user id (database identity)
      email: user.email,
      name: user.name || "",
      image: user.image || "",
    },
    secret,
    { algorithm: "HS256", expiresIn: EXPIRES_IN_SECONDS },
  )
  return { token, user }
}

/** HTTPOnly + SameSite=Lax (or None over HTTPS when configured). */
async function setJwtCookie(token) {
  const cookieStore = await cookies()
  cookieStore.set(COOKIE_NAME, token, getCookieOptions(EXPIRES_IN_SECONDS))
}

async function clearJwtCookie() {
  const cookieStore = await cookies()
  cookieStore.set(COOKIE_NAME, "", getCookieOptions(0))
}

/** POST — mint for the current session; 401 when not signed in. */
export async function POST() {
  try {
    const minted = await mintToken()
    if (!minted) {
      return NextResponse.json({ error: "You must be signed in." }, { status: 401 })
    }
    await setJwtCookie(minted.token)
    return NextResponse.json({
      ok: true,
      expiresInSeconds: EXPIRES_IN_SECONDS,
      user: { name: minted.user.name, email: minted.user.email, image: minted.user.image },
    })
  } catch (error) {
    console.error("token mint failed:", error)
    return NextResponse.json({ error: "Could not create an API token." }, { status: 500 })
  }
}

/**
 * GET — used by proxy.js: if a valid BetterAuth session exists but the JWT
 * cookie is missing/expired, mint one and send the user back, so a refresh
 * of a private route never logs anyone out.
 */
export async function GET(request) {
  try {
    const minted = await mintToken()
    if (!minted) {
      const next = safeNext(request)
      return NextResponse.redirect(new URL(`/login?next=${encodeURIComponent(next)}`, request.url))
    }
    await setJwtCookie(minted.token)
    return NextResponse.redirect(new URL(safeNext(request), request.url))
  } catch (error) {
    console.error("token mint failed:", error)
    return NextResponse.json({ error: "Could not create an API token." }, { status: 500 })
  }
}

/** DELETE — sign-out companion: drop the JWT so the API access ends too. */
export async function DELETE() {
  await clearJwtCookie()
  return NextResponse.json({ ok: true })
}

/** Only same-site absolute paths ("/…") — never "//evil.com" or full URLs. */
function safeNext(request) {
  const next = new URL(request.url).searchParams.get("next") || "/"
  return next.startsWith("/") && !next.startsWith("//") ? next : "/"
}

/**
 * BetterAuth catch-all: sign-in, sign-up, sign-out, get-session, Google
 * callback, etc. Mounted at /api/auth/[...all].
 */
import { auth } from "@/lib/auth"
import { toNextJsHandler } from "better-auth/next-js"

const handlers = toNextJsHandler(auth)

export async function GET(request) {
  return handlers.GET(request)
}

export async function POST(request) {
  return handlers.POST(request)
}

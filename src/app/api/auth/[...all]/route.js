/**
 * BetterAuth catch-all: sign-in, sign-up, sign-out, get-session, Google
 * callback, etc. Mounted at /api/auth/[...all].
 *
 * Extra server gate on sign-up/sign-in:
 *   the request body is validated with the SAME rules as the browser form
 *   (src/lib/validation.js) before BetterAuth touches it — a raw curl can
 *   never register a weak password or malformed email, and a photo URL is
 *   always http(s). BetterAuth still owns credential verification and the
 *   actual database write.
 */
import { auth } from "@/lib/auth"
import { toNextJsHandler } from "better-auth/next-js"
import { validateSignUp, validateSignIn } from "@/lib/validation"

const handlers = toNextJsHandler(auth)

/** True for the email/password endpoints we guard. */
function isCredentialPath(pathname, method) {
  if (method !== "POST") return false
  return pathname.endsWith("/sign-up/email") || pathname.endsWith("/sign-in/email")
}

function reject(message, field) {
  return Response.json(
    { message, code: "INVALID_FIELD", field },
    { status: 422 },
  )
}

export async function GET(request) {
  return handlers.GET(request)
}

export async function POST(request) {
  const { pathname } = new URL(request.url)

  if (isCredentialPath(pathname, "POST")) {
    let body
    try {
      body = await request.json()
    } catch {
      return reject("Request body must be valid JSON.")
    }

    const result = pathname.endsWith("/sign-up/email")
      ? validateSignUp(body)
      : validateSignIn(body)

    if (!result.ok) return reject(result.message, result.field)

    // Rebuild a FRESH request with the NORMALIZED fields (trimmed
    // email/name, validated photo) so BetterAuth stores exactly what we
    // verified — other accepted fields (e.g. rememberMe) pass through.
    // (Cannot reuse `new Request(request, …)`: Next patches the Request
    // class with private state that the constructor rejects.)
    const headers = new Headers(request.headers)
    headers.delete("content-length") // recomputed for the new body
    const payload = { ...body, ...result.data }
    if (!payload.image) delete payload.image // blank photo → omit, not ""
    const normalized = new Request(request.url, {
      method: "POST",
      headers,
      body: JSON.stringify(payload),
    })
    return handlers.POST(normalized)
  }

  return handlers.POST(request)
}

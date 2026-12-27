/**
 * Shared auth validation — used by BOTH the browser forms and the server
 * gate in app/api/auth/[...all]/route.js, so the rules can never drift
 * apart. Pure functions, no server dependencies: safe to import anywhere.
 *
 * Policy (assignment):
 *   - password: minimum 6 characters, at least one uppercase and one
 *     lowercase letter
 *   - email:    well-formed address
 *   - name:     required for registration
 *   - photo:    optional URL; must be http(s) when present
 *
 * Sign-in only checks FORMAT — accounts may predate the password policy
 * and BetterAuth verifies the actual credentials.
 */

export const PASSWORD_MIN_LENGTH = 6

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

/** http(s) only — blocks javascript:, data: and other script vectors. */
const PHOTO_RE = /^https?:\/\/[^\s/$.?#][^\s]*$/i

/** Returns null when the password satisfies the policy, else a message. */
export function checkPassword(password) {
  if (typeof password !== "string" || password.length < PASSWORD_MIN_LENGTH) {
    return `Password must be at least ${PASSWORD_MIN_LENGTH} characters.`
  }
  if (!/[A-Z]/.test(password)) {
    return "Password must contain at least one uppercase letter."
  }
  if (!/[a-z]/.test(password)) {
    return "Password must contain at least one lowercase letter."
  }
  return null
}

/** Live checklist state for the register form's hints. */
export function passwordChecks(password) {
  const value = typeof password === "string" ? password : ""
  return [
    { label: `At least ${PASSWORD_MIN_LENGTH} characters`, passed: value.length >= PASSWORD_MIN_LENGTH },
    { label: "One uppercase letter", passed: /[A-Z]/.test(value) },
    { label: "One lowercase letter", passed: /[a-z]/.test(value) },
  ]
}

/**
 * Validates a sign-up payload.
 * @returns {{ok: true, data: {name: string, email: string, password: string, image?: string}}
 *          |{ok: false, message: string, field?: string}}
 */
export function validateSignUp(body) {
  const name = typeof body?.name === "string" ? body.name.trim() : ""
  if (!name) return { ok: false, message: "Please enter your name.", field: "name" }
  if (name.length > 100) return { ok: false, message: "Name must be 100 characters or fewer.", field: "name" }

  const email = typeof body?.email === "string" ? body.email.trim() : ""
  if (!email) return { ok: false, message: "Please enter your email.", field: "email" }
  if (!EMAIL_RE.test(email)) return { ok: false, message: "Please enter a valid email address.", field: "email" }

  const password = body?.password
  const passwordError = checkPassword(password)
  if (passwordError) return { ok: false, message: passwordError, field: "password" }

  // Optional photo URL — validated, never blank-stuffed.
  const image = typeof body?.image === "string" ? body.image.trim() : ""
  if (image) {
    if (image.length > 500) return { ok: false, message: "Photo URL must be 500 characters or fewer.", field: "image" }
    if (!PHOTO_RE.test(image)) return { ok: false, message: "Photo must be a valid http(s) URL.", field: "image" }
  }

  const data = { name, email, password }
  if (image) data.image = image
  return { ok: true, data }
}

/**
 * Validates a sign-in payload (format only — BetterAuth checks credentials).
 * @returns {{ok: true, data: {email: string, password: string}}
 *          |{ok: false, message: string, field?: string}}
 */
export function validateSignIn(body) {
  const email = typeof body?.email === "string" ? body.email.trim() : ""
  if (!email) return { ok: false, message: "Please enter your email.", field: "email" }
  if (!EMAIL_RE.test(email)) return { ok: false, message: "Please enter a valid email address.", field: "email" }

  const password = body?.password
  if (typeof password !== "string" || password.length === 0) {
    return { ok: false, message: "Please enter your password.", field: "password" }
  }

  return { ok: true, data: { email, password } }
}

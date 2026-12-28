import { redirect } from "next/navigation"
import { getSessionUser } from "@/lib/require-user"
import { SignInForm } from "@/components/auth-forms"

export const metadata = { title: "Sign in — StudioSpace" }

// Reads the session cookie per request → must render at request time.
export const instant = false

/** Only same-site absolute paths ("/…") — never "//evil.com" or URLs. */
function safeNext(next) {
  return next && next.startsWith("/") && !next.startsWith("//") ? next : "/"
}

/**
 * Signed-in visitors never see this page: the server checks the BetterAuth
 * session cookie before rendering and sends them to ?next=… (intended
 * route) instead. The form repeats the check client-side for the moment a
 * session appears after a client-side sign-in.
 */
export default async function LoginPage({ searchParams }) {
  const user = await getSessionUser()
  if (user) {
    const { next } = await searchParams
    redirect(safeNext(next))
  }
  const googleEnabled = Boolean(
    process.env.GOOGLE_CLIENT_ID?.trim() && process.env.GOOGLE_CLIENT_SECRET?.trim(),
  )
  return <SignInForm googleEnabled={googleEnabled} />
}

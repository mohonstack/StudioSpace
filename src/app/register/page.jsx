import { redirect } from "next/navigation"
import { getSessionUser } from "@/lib/require-user"
import { SignUpForm } from "@/components/auth-forms"

export const metadata = { title: "Create account — StudioSpace" }

// Reads the session cookie per request → must render at request time.
export const instant = false

/** Only same-site absolute paths ("/…") — never "//evil.com" or URLs. */
function safeNext(next) {
  return next && next.startsWith("/") && !next.startsWith("//") ? next : "/"
}

/**
 * Already-authenticated visitors are redirected to their intended route
 * (server-side check of the session cookie — no flash of the form).
 */
export default async function RegisterPage({ searchParams }) {
  const user = await getSessionUser()
  if (user) {
    const { next } = await searchParams
    redirect(safeNext(next))
  }
  const googleEnabled = Boolean(
    process.env.GOOGLE_CLIENT_ID?.trim() && process.env.GOOGLE_CLIENT_SECRET?.trim(),
  )
  return <SignUpForm googleEnabled={googleEnabled} />
}

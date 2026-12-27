/**
 * Server-side session helpers for pages, server components and server
 * mutations ("use server" actions).
 *
 * Usage in a private page (server component):
 *   const user = await requireUser() // redirects to /login when signed out
 *   const user = await requireUser({ next: "/bookings" }) // preserves target
 *
 * Usage in a server action / mutation:
 *   const user = await requireUser({ redirect: false }) // null when signed out
 *   // trust ONLY `user` — never identity fields from the action's arguments
 */
import { headers } from "next/headers"
import { redirect } from "next/navigation"
import { auth } from "@/lib/auth"

/**
 * Returns the verified BetterAuth session user, or null when signed out.
 * The identity comes from the httpOnly session cookie — never from input.
 */
export async function getSessionUser() {
  const session = await auth.api.getSession({ headers: await headers() })
  return session?.user ?? null
}

/**
 * Gate for private pages and server mutations.
 *   - `redirect: true` (default) → unauthenticated visitors go to
 *     /login?next=<next> (pass the current path so login can return them)
 *   - `redirect: false` → returns null instead, so an action can respond
 *     with its own 401-style result
 */
export async function requireUser({ next = "/", redirect: shouldRedirect = true } = {}) {
  const user = await getSessionUser()
  if (user) return user
  if (shouldRedirect) {
    const target = next.startsWith("/") && !next.startsWith("//") ? next : "/"
    redirect(`/login?next=${encodeURIComponent(target)}`)
  }
  return null
}

import { requireUser } from "@/lib/require-user"
import BookingsLookup from "@/components/BookingsLookup"

export const metadata = { title: "My bookings — StudioSpace" }

// Private page: reads the session cookie per request, so it must render at
// request time instead of being prerendered.
export const instant = false

/**
 * Private page: the server checks the BetterAuth session cookie before
 * rendering — anonymous visitors are redirected to /login?next=/bookings.
 * Refreshing while signed in always renders (session cookie persists), and
 * proxy.js additionally keeps the JWT cookie fresh for the API calls below.
 */
export default async function BookingsPage() {
  await requireUser({ next: "/bookings" })

  return (
    <div className="mx-auto w-full max-w-3xl flex-1 px-4 py-10">
      <h1 className="text-3xl font-semibold tracking-tight text-white">My bookings</h1>
      <p className="mt-1 mb-6 text-zinc-400">
        Everything reserved on your account — cancel anytime before the start time.
      </p>
      <BookingsLookup />
    </div>
  )
}

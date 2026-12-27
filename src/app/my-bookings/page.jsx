import Link from "next/link"
import { requireUser } from "@/lib/require-user"
import BookingsLookup from "@/components/BookingsLookup"

export const metadata = {
  title: "My bookings — StudioSpace",
}

// Private page: checks session cookie per request.
export const instant = false

export default async function MyBookingsPage() {
  await requireUser({ next: "/my-bookings" })

  return (
    <div className="mx-auto w-full max-w-4xl flex-1 px-4 py-10">
      <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-semibold tracking-tight text-white">
            My bookings
          </h1>
          <p className="mt-1 text-zinc-400">
            Track your studio reservations. Pending bookings can be cancelled anytime.
          </p>
        </div>

        <Link
          href="/studios"
          className="inline-flex h-10 items-center rounded-lg border border-zinc-700 px-4 text-sm font-medium text-zinc-200 transition hover:bg-zinc-900"
        >
          Browse studios
        </Link>
      </div>

      <BookingsLookup />
    </div>
  )
}

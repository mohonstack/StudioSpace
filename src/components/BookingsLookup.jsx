"use client"

import { useCallback, useEffect, useState } from "react"
import { useRouter } from "next/navigation"
import Link from "next/link"

/**
 * "My bookings" — the list comes from the JWT cookie, never from an email
 * the visitor types: GET /api/bookings needs no query at all, the server
 * scopes the result to the authenticated identity.
 */
export default function BookingsLookup() {
  const router = useRouter()
  const [bookings, setBookings] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)

  // No setState runs synchronously here (loading/error already start in the
  // right state for the mount fetch) — updates happen after the awaits, so
  // the effect body itself never triggers a cascading render.
  const fetchBookings = useCallback(
    async ({ retry = true } = {}) => {
      try {
        let res = await fetch("/api/bookings")

        // JWT missing/expired but session alive → mint once and retry, so a
        // refresh never dumps an authenticated user out of this page.
        if (res.status === 401 && retry) {
          const minted = await fetch("/api/token", { method: "POST" }).then((r) => r.ok)
          if (minted) {
            res = await fetch("/api/bookings")
          } else {
            router.replace("/login?next=/bookings")
            return
          }
        }

        if (res.status === 401) {
          router.replace("/login?next=/bookings")
          return
        }

        const data = await res.json()
        if (!res.ok) {
          setError(data.message ?? "Could not load bookings.")
          setBookings(null)
        } else {
          setBookings(data.bookings)
        }
      } catch {
        setError("Network error — please try again.")
      } finally {
        setLoading(false)
      }
    },
    [router],
  )

  useEffect(() => {
    fetchBookings()
  }, [fetchBookings])

  async function cancel(id) {
    setError(null)
    try {
      // Ownership is checked server-side against the JWT identity — no
      // email is sent from here.
      const res = await fetch(`/api/bookings/${id}/cancel`, { method: "PATCH" })
      if (!res.ok) {
        const data = await res.json()
        setError(data.message ?? "Could not cancel.")
      } else {
        await fetchBookings({ retry: false })
      }
    } catch {
      setError("Network error — please try again.")
    }
  }

  if (loading) {
    return <p className="py-10 text-center text-zinc-500">Loading your bookings…</p>
  }

  return (
    <div className="flex flex-col gap-3">
      {error && (
        <p className="rounded-lg border border-red-800 bg-red-950/40 px-3 py-2 text-sm text-red-300">
          {error}
        </p>
      )}

      {bookings !== null && bookings.length === 0 && (
        <p className="py-10 text-center text-zinc-500">
          No bookings yet —{" "}
          <Link href="/studios" className="text-violet-400 hover:text-violet-300">
            browse studios
          </Link>{" "}
          to book your first session.
        </p>
      )}

      {bookings?.map((b) => (
        <div
          key={b._id}
          className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-zinc-800 bg-zinc-900 p-4"
        >
          <div>
            <div className="font-medium text-zinc-100">
              {b.studioName || b.studioId}
              {b.status === "cancelled" && (
                <span className="ml-2 rounded-full border border-zinc-700 px-2 py-0.5 text-xs font-normal text-zinc-400">
                  cancelled
                </span>
              )}
            </div>
            <div className="text-sm text-zinc-400">
              {b.date} · {b.startTime} · {b.hours}h · ${b.pricePerHour * b.hours}
            </div>
          </div>

          {b.status === "confirmed" && (
            <button
              type="button"
              onClick={() => cancel(b._id)}
              className="rounded-md border border-zinc-700 px-3 py-1.5 text-sm text-red-400 hover:border-red-700 hover:bg-red-950/40"
            >
              Cancel
            </button>
          )}
        </div>
      ))}
    </div>
  )
}

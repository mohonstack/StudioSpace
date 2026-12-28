"use client"

import { useEffect, useMemo, useState } from "react"
import { useRouter } from "next/navigation"
import Link from "next/link"
import { toast } from "sonner"
import { apiFetch } from "@/lib/api-client"
import CancelBookingModal from "@/components/CancelBookingModal"
import StatusBadge from "@/components/StatusBadge"

const STATUS_FILTERS = ["All", "Pending", "Confirmed", "Completed", "Cancelled"]

function normalizeStatus(raw) {
  const value = String(raw || "").trim().toLowerCase()
  if (value === "pending") return "Pending"
  if (value === "confirmed") return "Confirmed"
  if (value === "completed") return "Completed"
  if (value === "cancelled" || value === "canceled") return "Cancelled"
  return "Pending"
}

function formatEndTime(booking) {
  if (booking.endTime) return booking.endTime
  const start = parseInt(String(booking.startTime).slice(0, 2), 10)
  if (Number.isNaN(start)) return ""
  return `${String(start + (booking.hours || 1)).padStart(2, "0")}:00`
}

/**
 * Displays the authenticated user's own reservations (GET /api/bookings).
 * Shows status badges (Pending, Confirmed, Completed, Cancelled), filter tabs,
 * and allows cancellation ONLY for Pending bookings with a confirmation modal.
 */
export default function BookingsLookup() {
  const router = useRouter()
  const [bookings, setBookings] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const [statusFilter, setStatusFilter] = useState("All")
  const [cancelTarget, setCancelTarget] = useState(null)
  const [cancelling, setCancelling] = useState(false)
  const [downloadingId, setDownloadingId] = useState(null)

  useEffect(() => {
    let alive = true
    ;(async () => {
      try {
        const res = await apiFetch("/api/bookings")

        if (res.status === 401) {
          if (alive) router.replace("/login?next=/my-bookings")
          return
        }

        const data = await res.json().catch(() => ({}))
        if (!alive) return
        if (!res.ok) {
          const message = data?.message ?? "Could not load bookings."
          setError(message)
          toast.error(message)
          setBookings(null)
        } else {
          setError(null)
          const list = Array.isArray(data.bookings)
            ? data.bookings.map((b) => ({
                ...b,
                status: normalizeStatus(b.status),
              }))
            : []
          setBookings(list)
        }
      } catch {
        if (alive) toast.error("Could not load bookings. Check your connection and try again.")
        if (alive) setError("Network error — please try again.")
      } finally {
        if (alive) setLoading(false)
      }
    })()

    return () => {
      alive = false
    }
  }, [router])

  const filteredBookings = useMemo(() => {
    if (!Array.isArray(bookings)) return []
    if (statusFilter === "All") return bookings
    return bookings.filter((b) => normalizeStatus(b.status) === statusFilter)
  }, [bookings, statusFilter])

  async function confirmCancel() {
    if (!cancelTarget) return
    setCancelling(true)
    try {
      const res = await apiFetch(
        `/api/bookings/${encodeURIComponent(cancelTarget._id)}/cancel`,
        { method: "PATCH" },
      )

      if (res.status === 401) {
        toast.error("Session expired. Please sign in again.")
        router.replace("/login?next=/my-bookings")
        return
      }

      const data = await res.json().catch(() => ({}))
      if (!res.ok) {
        toast.error(data?.message ?? "Could not cancel booking.")
        return
      }

      setBookings((prev) =>
        prev
          ? prev.map((item) =>
              item._id === cancelTarget._id
                ? { ...item, status: "Cancelled" }
                : item,
            )
          : [],
      )
      toast.success("Booking cancelled.")
      setCancelTarget(null)
      router.refresh()
    } catch {
      toast.error("Network error — please try again.")
    } finally {
      setCancelling(false)
    }
  }

  async function downloadReceipt(booking) {
    setDownloadingId(booking._id)
    try {
      const response = await apiFetch(`/api/bookings/${encodeURIComponent(booking._id)}/invoice`)
      if (response.status === 401) {
        toast.error("Session expired. Please sign in again.")
        router.replace("/login?next=/my-bookings")
        return
      }
      if (!response.ok) {
        const data = await response.json().catch(() => ({}))
        toast.error(data?.message || "Could not download the receipt.")
        return
      }

      const file = await response.blob()
      const url = URL.createObjectURL(file)
      const anchor = document.createElement("a")
      anchor.href = url
      anchor.download = `studiospace-receipt-${String(booking._id).slice(-12)}.pdf`
      document.body.appendChild(anchor)
      anchor.click()
      anchor.remove()
      window.setTimeout(() => URL.revokeObjectURL(url), 1000)
      toast.success("Receipt downloaded.")
    } catch {
      toast.error("Network error — please try downloading the receipt again.")
    } finally {
      setDownloadingId(null)
    }
  }

  if (loading) {
    return (
      <div className="flex flex-col gap-3">
        {[1, 2, 3].map((i) => (
          <div
            key={i}
            className="h-28 animate-pulse rounded-2xl border border-zinc-800 bg-zinc-900/60"
          />
        ))}
      </div>
    )
  }

  return (
    <>
      {error && bookings === null && (
        <div className="rounded-2xl border border-rose-900/60 bg-rose-950/20 px-5 py-6" role="alert">
          <p className="font-medium text-rose-200">Bookings couldn’t be loaded</p>
          <p className="mt-1 text-sm text-rose-200/70">{error}</p>
          <button type="button" onClick={() => window.location.reload()} className="mt-4 rounded-lg border border-rose-800/70 px-3 py-2 text-sm font-medium text-rose-200 hover:bg-rose-950/50">Try again</button>
        </div>
      )}

      {bookings && bookings.length > 0 && (
        <div
          className="mb-5 flex flex-wrap gap-2"
          role="group"
          aria-label="Filter bookings by status"
        >
          {STATUS_FILTERS.map((status) => {
            const count =
              status === "All"
                ? bookings.length
                : bookings.filter((b) => normalizeStatus(b.status) === status)
                    .length
            return (
              <button
                key={status}
                type="button"
                onClick={() => setStatusFilter(status)}
                aria-pressed={statusFilter === status}
                className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-medium transition ${
                  statusFilter === status
                    ? "bg-white text-zinc-950"
                    : "border border-zinc-800 bg-zinc-900 text-zinc-300 hover:border-zinc-600"
                }`}
              >
                <span>{status}</span>
                <span
                  className={
                    statusFilter === status ? "text-zinc-600" : "text-zinc-500"
                  }
                >
                  {count}
                </span>
              </button>
            )
          })}
        </div>
      )}

      {bookings !== null && bookings.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-zinc-800 bg-zinc-900/40 px-6 py-16 text-center">
          <div className="text-4xl">📅</div>
          <h2 className="mt-3 text-lg font-semibold text-white">
            No bookings yet
          </h2>
          <p className="mx-auto mt-1 max-w-md text-sm text-zinc-400">
            Browse available studios and submit your first booking request.
          </p>
          <Link
            href="/studios"
            className="mt-6 inline-flex h-10 items-center rounded-lg bg-white px-5 text-sm font-semibold text-zinc-950 hover:bg-zinc-200"
          >
            Browse studios
          </Link>
        </div>
      ) : bookings !== null && filteredBookings.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-zinc-800 bg-zinc-900/40 px-6 py-12 text-center">
          <p className="text-sm text-zinc-400">
            No <span className="font-medium text-zinc-200">{statusFilter}</span>{" "}
            bookings found.
          </p>
          <button
            type="button"
            onClick={() => setStatusFilter("All")}
            className="mt-4 rounded-lg border border-zinc-700 px-4 py-1.5 text-xs font-medium text-zinc-200 hover:bg-zinc-800"
          >
            Show all bookings
          </button>
        </div>
      ) : (
        <div className="flex flex-col gap-4">
          {filteredBookings.map((b) => {
            const status = normalizeStatus(b.status)
            const total =
              typeof b.totalPrice === "number"
                ? b.totalPrice
                : (Number(b.pricePerHour) || 0) * (Number(b.hours) || 1)
            const endTime = formatEndTime(b)

            return (
              <article
                key={b._id}
                className="flex flex-col gap-4 rounded-2xl border border-zinc-800 bg-zinc-900 p-5 sm:flex-row sm:items-start sm:justify-between"
              >
                <div className="flex flex-col gap-2">
                  <div className="flex flex-wrap items-center gap-2.5">
                    <Link
                      href={`/studios/${b.studioId}`}
                      className="text-lg font-semibold text-white hover:text-violet-300"
                    >
                      {b.studioName || b.studioId}
                    </Link>
                    <StatusBadge status={status} />
                  </div>

                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-zinc-300">
                    <span>📅 {b.date}</span>
                    <span>
                      🕒 {b.startTime}
                      {endTime ? `–${endTime}` : ""} ({b.hours}h)
                    </span>
                    <span className="font-semibold text-white">${total}</span>
                  </div>

                  <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-zinc-400">
                    {b.guests !== undefined && (
                      <span>
                        Guests: <span className="text-zinc-200">{b.guests}</span>
                      </span>
                    )}
                    {b.purpose && (
                      <span>
                        Purpose:{" "}
                        <span className="text-zinc-200">{b.purpose}</span>
                      </span>
                    )}
                    {b.contactPhone && (
                      <span>
                        Phone:{" "}
                        <span className="text-zinc-200">{b.contactPhone}</span>
                      </span>
                    )}
                    {typeof b.securityDeposit === "number" &&
                      b.securityDeposit > 0 && (
                        <span>
                          Deposit:{" "}
                          <span className="text-zinc-200">
                            ${b.securityDeposit}
                          </span>
                        </span>
                      )}
                  </div>

                  {b.notes && (
                    <p className="mt-1 rounded-lg border border-zinc-800 bg-zinc-950/60 px-3 py-2 text-xs text-zinc-400">
                      {b.notes}
                    </p>
                  )}
                </div>

                <div className="flex shrink-0 flex-wrap items-center gap-2 sm:flex-col sm:items-end">
                  <Link
                    href={`/studios/${b.studioId}`}
                    className="rounded-lg border border-zinc-700 px-3 py-1.5 text-xs font-medium text-zinc-200 transition hover:bg-zinc-800"
                  >
                    View studio
                  </Link>

                  {status === "Pending" && (
                    <button
                      type="button"
                      onClick={() => setCancelTarget(b)}
                      className="rounded-lg border border-red-900/70 bg-red-950/30 px-3 py-1.5 text-xs font-semibold text-red-400 transition hover:bg-red-950/60"
                    >
                      Cancel booking
                    </button>
                  )}

                  {status === "Confirmed" && (
                    <button
                      type="button"
                      onClick={() => downloadReceipt(b)}
                      disabled={downloadingId === b._id}
                      className="rounded-lg border border-violet-500/40 bg-violet-500/10 px-3 py-1.5 text-xs font-semibold text-violet-200 transition hover:bg-violet-500/20 disabled:cursor-wait disabled:opacity-60"
                    >
                      {downloadingId === b._id ? "Preparing PDF…" : "Download receipt"}
                    </button>
                  )}
                </div>
              </article>
            )
          })}
        </div>
      )}

      <CancelBookingModal
        open={Boolean(cancelTarget)}
        booking={cancelTarget}
        cancelling={cancelling}
        onClose={() => setCancelTarget(null)}
        onConfirm={confirmCancel}
      />
    </>
  )
}

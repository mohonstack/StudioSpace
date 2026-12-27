"use client"

import { useEffect, useState } from "react"
import { useRouter } from "next/navigation"
import Link from "next/link"
import { toast } from "sonner"

/**
 * Sidebar booking form with live availability.
 * Submits reservations with status "Pending" and computes identity/price server-side.
 */
function todayISO() {
  const d = new Date()
  return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10)
}

function formatHour(hour) {
  return `${String(hour).padStart(2, "0")}:00`
}

export default function BookingForm({ studioId, openHour, closeHour }) {
  const router = useRouter()
  const [date, setDate] = useState(todayISO)
  const [slots, setSlots] = useState(null)
  const [loading, setLoading] = useState(true)
  const [selected, setSelected] = useState(null)
  const [hours, setHours] = useState(1)
  const [error, setError] = useState(null)
  const [booking, setBooking] = useState(null)
  const [submitting, setSubmitting] = useState(false)
  const [reloadKey, setReloadKey] = useState(0)

  useEffect(() => {
    let alive = true
    ;(async () => {
      try {
        const res = await fetch(
          `/api/studios/${studioId}/availability?date=${date}`,
          { cache: "no-store" },
        )
        const data = await res.json()
        if (alive) setSlots(data.slots ?? null)
      } catch {
        if (alive) setSlots(null)
      } finally {
        if (alive) setLoading(false)
      }
    })()
    return () => {
      alive = false
    }
  }, [studioId, date, reloadKey])

  const startHour = selected ? parseInt(selected.slice(0, 2), 10) : null
  const maxHours = Math.min(
    12,
    startHour !== null ? (closeHour === 24 ? 24 : closeHour) - startHour : 12,
  )

  async function submit(e) {
    e.preventDefault()
    setError(null)
    if (!selected) {
      setError("Pick a start time first.")
      return
    }
    setSubmitting(true)
    try {
      const endTime = formatHour(startHour + hours)
      let res = await fetch("/api/bookings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ studioId, date, startTime: selected, endTime }),
      })

      if (res.status === 401) {
        const refreshed = await fetch("/api/token", { method: "POST" }).then(
          (r) => r.ok,
        )
        if (refreshed) {
          res = await fetch("/api/bookings", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ studioId, date, startTime: selected, endTime }),
          })
        } else {
          router.push(`/login?next=${encodeURIComponent(`/studios/${studioId}`)}`)
          return
        }
      }

      if (res.status === 401) {
        router.push(`/login?next=${encodeURIComponent(`/studios/${studioId}`)}`)
        return
      }

      const data = await res.json().catch(() => ({}))
      if (!res.ok) {
        const msg = data.message ?? "Something went wrong."
        setError(msg)
        toast.error(msg)
        setReloadKey((k) => k + 1)
      } else {
        setBooking(data.booking)
        toast.success("Booking submitted with status: Pending!")
      }
    } catch {
      const msg = "Network error — please try again."
      setError(msg)
      toast.error(msg)
    } finally {
      setSubmitting(false)
    }
  }

  if (booking) {
    return (
      <div className="rounded-xl border border-amber-700/70 bg-amber-950/30 p-6 text-center">
        <div className="text-4xl">🕒</div>
        <h3 className="mt-2 text-lg font-semibold text-amber-300">
          Booking request submitted!
        </h3>
        <p className="mt-1 text-sm text-zinc-300">
          {booking.date} · {booking.startTime}–{booking.endTime} ({booking.hours}h)
        </p>
        <p className="mt-2">
          <span className="inline-flex rounded-full border border-amber-700/60 bg-amber-950/60 px-2.5 py-0.5 text-xs font-medium text-amber-300">
            Status: {booking.status}
          </span>
        </p>
        <p className="mt-3 text-xs text-zinc-400">
          Signed in as <span className="text-zinc-200">{booking.email}</span>
        </p>
        <Link
          href="/my-bookings"
          className="mt-4 inline-block rounded-lg bg-white px-4 py-2 text-sm font-semibold text-zinc-950 hover:bg-zinc-200"
        >
          View my bookings
        </Link>
      </div>
    )
  }

  return (
    <form onSubmit={submit} className="flex flex-col gap-5">
      <div>
        <label className="mb-1.5 block text-sm font-medium text-zinc-300">Date</label>
        <input
          type="date"
          value={date}
          min={todayISO()}
          onChange={(e) => {
            setDate(e.target.value)
            setLoading(true)
            setSelected(null)
          }}
          className="h-10 w-full rounded-lg border border-zinc-800 bg-zinc-900 px-3 text-sm text-zinc-100 focus:border-violet-500 focus:outline-none"
        />
      </div>

      <div>
        <label className="mb-1.5 block text-sm font-medium text-zinc-300">
          Start time{" "}
          <span className="text-zinc-500">
            ({openHour}:00–{closeHour}:00)
          </span>
        </label>
        {loading ? (
          <p className="text-sm text-zinc-500">Loading availability…</p>
        ) : !slots || slots.length === 0 ? (
          <p className="text-sm text-zinc-500">No slots for this date.</p>
        ) : (
          <div className="grid grid-cols-4 gap-2 sm:grid-cols-6">
            {slots.map((slot) => (
              <button
                key={slot.time}
                type="button"
                disabled={!slot.available}
                onClick={() => {
                  setSelected(slot.time)
                  setHours((h) => Math.min(h, 12))
                }}
                className={`rounded-md border px-2 py-2 text-xs font-medium transition ${
                  selected === slot.time
                    ? "border-violet-500 bg-violet-600 text-white"
                    : slot.available
                      ? "border-zinc-700 bg-zinc-900 text-zinc-200 hover:border-zinc-500"
                      : "cursor-not-allowed border-zinc-800 bg-zinc-900/40 text-zinc-600 line-through"
                }`}
              >
                {slot.time}
              </button>
            ))}
          </div>
        )}
      </div>

      <div>
        <label className="mb-1.5 block text-sm font-medium text-zinc-300">
          Duration
        </label>
        <select
          value={hours}
          onChange={(e) => setHours(Number(e.target.value))}
          disabled={!selected}
          className="h-10 w-full rounded-lg border border-zinc-800 bg-zinc-900 px-3 text-sm text-zinc-100 focus:border-violet-500 focus:outline-none disabled:opacity-50"
        >
          {Array.from({ length: maxHours }, (_, i) => i + 1).map((h) => (
            <option key={h} value={h}>
              {h} hour{h > 1 ? "s" : ""}
              {selected ? ` (until ${formatHour(startHour + h)})` : ""}
            </option>
          ))}
        </select>
      </div>

      <p className="rounded-lg border border-zinc-800 bg-zinc-950 px-3 py-2 text-xs text-zinc-500">
        Bookings are saved with status <span className="text-amber-300">Pending</span> under your signed-in account.
      </p>

      {error && (
        <p className="rounded-lg border border-red-800 bg-red-950/40 px-3 py-2 text-sm text-red-300">
          {error}
        </p>
      )}

      <button
        type="submit"
        disabled={submitting || !selected}
        className="h-11 rounded-lg bg-white text-sm font-semibold text-zinc-950 transition hover:bg-zinc-200 disabled:cursor-not-allowed disabled:opacity-40"
      >
        {submitting
          ? "Submitting…"
          : selected
            ? `Request ${selected}–${formatHour(startHour + hours)}`
            : "Select a time"}
      </button>
    </form>
  )
}

"use client"

import { useEffect, useState } from "react"
import { useRouter } from "next/navigation"
import Link from "next/link"

/**
 * Booking form with live availability.
 *
 * Identity is NEVER taken from this form: name/email are stripped on the
 * server from the verified session (JWT cookie -> MongoDB). The form only
 * collects what is genuinely client input: studio, date, time, duration.
 * An unauthenticated submit (401) sends the visitor to /login?next=… and
 * back to this studio afterwards.
 */
function todayISO() {
  const d = new Date()
  return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10)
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

  // Availability fetch: no setState runs synchronously in the effect body
  // (initial loading/selection state is already correct); updates happen in
  // the async continuation. Date changes re-enable loading from the input's
  // onChange handler instead.
  useEffect(() => {
    let alive = true
    ;(async () => {
      try {
        const res = await fetch(`/api/studios/${studioId}/availability?date=${date}`)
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
    startHour !== null ? (closeHour === 24 ? 24 : closeHour) - startHour : 12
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
      // NOTE: no name/email here — the server fills them from the session.
      const res = await fetch("/api/bookings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ studioId, date, startTime: selected, hours }),
      })

      if (res.status === 401) {
        // Not signed in (or JWT expired): sign in and come back.
        router.push(`/login?next=${encodeURIComponent(`/studios/${studioId}`)}`)
        return
      }

      const data = await res.json()
      if (!res.ok) {
        setError(data.message ?? "Something went wrong.")
        setReloadKey((k) => k + 1) // slot was taken — refresh availability
      } else {
        setBooking(data.booking)
      }
    } catch {
      setError("Network error — please try again.")
    } finally {
      setSubmitting(false)
    }
  }

  if (booking) {
    return (
      <div className="rounded-xl border border-emerald-700 bg-emerald-950/40 p-6 text-center">
        <div className="text-4xl">✅</div>
        <h3 className="mt-2 text-lg font-semibold text-emerald-300">Booking confirmed!</h3>
        <p className="mt-1 text-sm text-zinc-300">
          {booking.date} at {booking.startTime} · {booking.hours}h ·{" "}
          <span className="font-mono">{booking._id}</span>
        </p>
        <p className="mt-3 text-sm text-zinc-400">
          Signed in as <span className="text-zinc-200">{booking.email}</span>
        </p>
        <Link
          href="/bookings"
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
            setLoading(true) // effect refetches for the new date
            setSelected(null) // old slots no longer apply
          }}
          className="h-10 w-full rounded-lg border border-zinc-800 bg-zinc-900 px-3 text-sm text-zinc-100 focus:border-violet-500 focus:outline-none"
        />
      </div>

      <div>
        <label className="mb-1.5 block text-sm font-medium text-zinc-300">
          Start time <span className="text-zinc-500">({openHour}:00–{closeHour}:00)</span>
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
        <label className="mb-1.5 block text-sm font-medium text-zinc-300">Duration</label>
        <select
          value={hours}
          onChange={(e) => setHours(Number(e.target.value))}
          disabled={!selected}
          className="h-10 w-full rounded-lg border border-zinc-800 bg-zinc-900 px-3 text-sm text-zinc-100 focus:border-violet-500 focus:outline-none disabled:opacity-50"
        >
          {Array.from({ length: maxHours }, (_, i) => i + 1).map((h) => (
            <option key={h} value={h}>
              {h} hour{h > 1 ? "s" : ""}
            </option>
          ))}
        </select>
      </div>

      <p className="rounded-lg border border-zinc-800 bg-zinc-950 px-3 py-2 text-xs text-zinc-500">
        You&apos;ll book as your signed-in account — no name or email needed here.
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
        {submitting ? "Booking…" : selected ? `Book ${selected} · ${hours}h` : "Select a time"}
      </button>
    </form>
  )
}

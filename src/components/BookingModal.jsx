"use client"

import { useEffect, useMemo, useState } from "react"
import { useRouter } from "next/navigation"
import { toast } from "sonner"

function todayISO() {
  const d = new Date()
  return new Date(d.getTime() - d.getTimezoneOffset() * 60000)
    .toISOString()
    .slice(0, 10)
}

function formatHour(hour) {
  return `${String(hour).padStart(2, "0")}:00`
}

async function fetchWithJwtRetry(url, options) {
  let res = await fetch(url, options)
  if (res.status === 401) {
    const refreshed = await fetch("/api/token", { method: "POST" }).then(
      (r) => r.ok,
    )
    if (refreshed) {
      res = await fetch(url, options)
    }
  }
  return res
}

/**
 * Full booking modal with date, start time, end time, guests, purpose,
 * contact phone, notes, live availability checks, and Pending status notice.
 */
export default function BookingModal({
  open,
  studio,
  currentUser,
  onClose,
  onBooked,
}) {
  const router = useRouter()
  const [date, setDate] = useState(todayISO)
  const [slots, setSlots] = useState(null)
  const [loadingSlots, setLoadingSlots] = useState(true)
  const [startTime, setStartTime] = useState("")
  const [endTime, setEndTime] = useState("")
  const [guests, setGuests] = useState("1")
  const [purpose, setPurpose] = useState("")
  const [contactPhone, setContactPhone] = useState("")
  const [notes, setNotes] = useState("")
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState(null)

  const maxCapacity =
    typeof studio?.maxCapacity === "number" && studio.maxCapacity > 0
      ? studio.maxCapacity
      : 50

  useEffect(() => {
    if (!open) return
    function onKeyDown(e) {
      if (e.key === "Escape" && !submitting) onClose()
    }
    window.addEventListener("keydown", onKeyDown)
    return () => window.removeEventListener("keydown", onKeyDown)
  }, [open, submitting, onClose])

  useEffect(() => {
    if (!open || !studio?.id) return
    let alive = true
    ;(async () => {
      try {
        const res = await fetch(
          `/api/studios/${encodeURIComponent(studio.id)}/availability?date=${encodeURIComponent(date)}`,
          { cache: "no-store" },
        )
        const data = await res.json().catch(() => ({}))
        if (alive) setSlots(Array.isArray(data?.slots) ? data.slots : [])
      } catch {
        if (alive) setSlots([])
      } finally {
        if (alive) setLoadingSlots(false)
      }
    })()
    return () => {
      alive = false
    }
  }, [open, studio?.id, date])

  const availableStartSlots = useMemo(() => {
    if (!Array.isArray(slots)) return []
    return slots.filter((s) => s.available)
  }, [slots])

  // Contiguous free end times starting from the selected start time (max 12h).
  const endTimeOptions = useMemo(() => {
    if (!startTime || !Array.isArray(slots)) return []
    const startHour = parseInt(startTime.slice(0, 2), 10)
    if (Number.isNaN(startHour)) return []

    const closeHour = studio?.closeHour === 24 ? 24 : studio?.closeHour ?? 22
    const maxEnd = Math.min(closeHour, startHour + 12)
    const slotMap = new Map(slots.map((s) => [s.time, s.available]))

    const options = []
    for (let h = startHour; h < maxEnd; h++) {
      if (!slotMap.get(formatHour(h))) break
      options.push(formatHour(h + 1))
    }
    return options
  }, [startTime, slots, studio])

  const durationHours = useMemo(() => {
    if (!startTime || !endTime) return 0
    const s = parseInt(startTime.slice(0, 2), 10)
    const e = parseInt(endTime.slice(0, 2), 10)
    return Number.isNaN(s) || Number.isNaN(e) || e <= s ? 0 : e - s
  }, [startTime, endTime])

  const estimatedTotal = durationHours * (Number(studio?.pricePerHour) || 0)
  const securityDeposit =
    typeof studio?.securityDeposit === "number" ? studio.securityDeposit : 0

  if (!open || !studio) return null

  async function handleSubmit(e) {
    e.preventDefault()
    setError(null)

    if (!currentUser) {
      toast.error("Please sign in to book a studio.")
      onClose()
      router.push(`/login?next=${encodeURIComponent(`/studios/${studio.id}`)}`)
      return
    }
    if (!date) {
      const msg = "Please select a booking date."
      setError(msg)
      toast.error(msg)
      return
    }
    if (!startTime) {
      const msg = "Please choose a start time."
      setError(msg)
      toast.error(msg)
      return
    }
    if (!endTime || durationHours < 1) {
      const msg = "Please choose an end time after the start time."
      setError(msg)
      toast.error(msg)
      return
    }

    const guestNum = Number(guests)
    if (!Number.isInteger(guestNum) || guestNum < 1 || guestNum > maxCapacity) {
      const msg = `Guests must be a whole number between 1 and ${maxCapacity}.`
      setError(msg)
      toast.error(msg)
      return
    }

    const cleanPurpose = purpose.trim()
    if (cleanPurpose.length < 2) {
      const msg = "Please enter the purpose of your booking."
      setError(msg)
      toast.error(msg)
      return
    }

    const cleanPhone = contactPhone.trim()
    if (!/^[+\d][\d\s\-()]{5,24}$/.test(cleanPhone)) {
      const msg = "Please enter a valid contact phone number."
      setError(msg)
      toast.error(msg)
      return
    }

    setSubmitting(true)
    try {
      const res = await fetchWithJwtRetry("/api/bookings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          studioId: studio.id,
          date,
          startTime,
          endTime,
          guests: guestNum,
          purpose: cleanPurpose,
          contactPhone: cleanPhone,
          notes: notes.trim(),
        }),
      })

      if (res.status === 401) {
        toast.error("Session expired. Please sign in again.")
        onClose()
        router.push(`/login?next=${encodeURIComponent(`/studios/${studio.id}`)}`)
        return
      }

      const data = await res.json().catch(() => ({}))
      if (!res.ok) {
        const msg = data?.message || "Could not submit booking."
        setError(msg)
        toast.error(msg)
        return
      }

      toast.success("Booking submitted with status: Pending!", {
        action: {
          label: "My Bookings",
          onClick: () => router.push("/my-bookings"),
        },
      })

      onBooked?.(data.booking)
      onClose()
      router.push("/my-bookings")
      router.refresh()
    } catch {
      const msg = "Network error — please try again."
      setError(msg)
      toast.error(msg)
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-black/80 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="booking-modal-title"
      onClick={() => {
        if (!submitting) onClose()
      }}
    >
      <div
        className="my-auto w-full max-w-xl rounded-2xl border border-zinc-800 bg-zinc-900 shadow-2xl shadow-black/70"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-4 border-b border-zinc-800 px-6 py-4">
          <div>
            <p className="text-xs font-medium uppercase tracking-wide text-violet-400">
              {studio.type} · ${studio.pricePerHour}/hr
            </p>
            <h2
              id="booking-modal-title"
              className="mt-0.5 text-xl font-semibold text-white"
            >
              Book {studio.name}
            </h2>
          </div>
          <button
            type="button"
            disabled={submitting}
            onClick={onClose}
            aria-label="Close booking modal"
            className="rounded-lg border border-zinc-800 px-2.5 py-1 text-sm text-zinc-400 hover:bg-zinc-800 hover:text-white"
          >
            ✕
          </button>
        </div>

        {/* Form */}
        <form onSubmit={handleSubmit} className="flex flex-col gap-4 p-6">
          {/* Date & Time */}
          <div className="grid gap-4 sm:grid-cols-3">
            <div>
              <label className="mb-1.5 block text-xs font-medium text-zinc-300">
                Booking date *
              </label>
              <input
                type="date"
                required
                min={todayISO()}
                value={date}
                onChange={(e) => {
                  setDate(e.target.value)
                  setLoadingSlots(true)
                  setStartTime("")
                  setEndTime("")
                }}
                className="h-10 w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3 text-sm text-zinc-100 focus:border-violet-500 focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-medium text-zinc-300">
                Start time *
              </label>
              <select
                required
                value={startTime}
                disabled={loadingSlots || availableStartSlots.length === 0}
                onChange={(e) => {
                  const val = e.target.value
                  setStartTime(val)
                  if (val) {
                    const h = parseInt(val.slice(0, 2), 10)
                    setEndTime(formatHour(h + 1))
                  } else {
                    setEndTime("")
                  }
                }}
                className="h-10 w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3 text-sm text-zinc-100 focus:border-violet-500 focus:outline-none disabled:opacity-50"
              >
                <option value="">
                  {loadingSlots
                    ? "Loading…"
                    : availableStartSlots.length === 0
                      ? "Fully booked"
                      : "Select start"}
                </option>
                {availableStartSlots.map((slot) => (
                  <option key={slot.time} value={slot.time}>
                    {slot.time}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-medium text-zinc-300">
                End time *
              </label>
              <select
                required
                value={endTime}
                disabled={!startTime || endTimeOptions.length === 0}
                onChange={(e) => setEndTime(e.target.value)}
                className="h-10 w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3 text-sm text-zinc-100 focus:border-violet-500 focus:outline-none disabled:opacity-50"
              >
                <option value="">Select end</option>
                {endTimeOptions.map((time) => (
                  <option key={time} value={time}>
                    {time}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Required details */}
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-xs font-medium text-zinc-300">
                Number of guests *{" "}
                <span className="text-zinc-500">(max {maxCapacity})</span>
              </label>
              <input
                type="number"
                required
                min="1"
                max={maxCapacity}
                step="1"
                value={guests}
                onChange={(e) => setGuests(e.target.value)}
                className="h-10 w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3 text-sm text-zinc-100 focus:border-violet-500 focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-medium text-zinc-300">
                Contact phone *
              </label>
              <input
                type="tel"
                required
                value={contactPhone}
                onChange={(e) => setContactPhone(e.target.value)}
                placeholder="+1 555 010 2030"
                className="h-10 w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3 text-sm text-zinc-100 placeholder:text-zinc-600 focus:border-violet-500 focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-medium text-zinc-300">
              Booking purpose *
            </label>
            <input
              type="text"
              required
              maxLength={120}
              value={purpose}
              onChange={(e) => setPurpose(e.target.value)}
              placeholder="e.g. Vocal recording session, product shoot, podcast episode"
              className="h-10 w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3 text-sm text-zinc-100 placeholder:text-zinc-600 focus:border-violet-500 focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-medium text-zinc-300">
              Notes / special requests{" "}
              <span className="text-zinc-500">(optional)</span>
            </label>
            <textarea
              rows={2}
              maxLength={500}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Gear requirements, setup time, accessibility needs…"
              className="w-full rounded-lg border border-zinc-700 bg-zinc-950 p-3 text-sm text-zinc-100 placeholder:text-zinc-600 focus:border-violet-500 focus:outline-none"
            />
          </div>

          {/* Summary */}
          <div className="rounded-xl border border-zinc-800 bg-zinc-950/70 p-4 text-sm">
            <div className="flex items-center justify-between text-zinc-400">
              <span>Booking as</span>
              <span className="truncate font-medium text-zinc-200">
                {currentUser?.name || currentUser?.email}
              </span>
            </div>
            <div className="mt-1.5 flex items-center justify-between text-zinc-400">
              <span>Initial status</span>
              <span className="rounded-full border border-amber-700/60 bg-amber-950/50 px-2.5 py-0.5 text-xs font-medium text-amber-300">
                Pending
              </span>
            </div>
            <div className="mt-2 flex items-center justify-between border-t border-zinc-800 pt-2">
              <span className="text-zinc-400">
                ${studio.pricePerHour}/hr × {durationHours || 0}h
              </span>
              <span className="font-semibold text-white">
                ${estimatedTotal}
              </span>
            </div>
            {securityDeposit > 0 && (
              <div className="mt-1 flex items-center justify-between text-xs text-zinc-500">
                <span>Refundable security deposit</span>
                <span>${securityDeposit}</span>
              </div>
            )}
          </div>

          {error && (
            <p className="rounded-lg border border-red-800 bg-red-950/40 px-3 py-2 text-sm text-red-300">
              {error}
            </p>
          )}

          <div className="flex flex-col-reverse gap-2.5 pt-1 sm:flex-row sm:justify-end">
            <button
              type="button"
              disabled={submitting}
              onClick={onClose}
              className="h-11 rounded-xl border border-zinc-700 px-5 text-sm font-medium text-zinc-200 hover:bg-zinc-800 disabled:opacity-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting || durationHours < 1 || loadingSlots}
              className="h-11 rounded-xl bg-gradient-to-r from-violet-500 to-fuchsia-500 px-6 text-sm font-semibold text-white transition hover:from-violet-400 hover:to-fuchsia-400 disabled:cursor-not-allowed disabled:opacity-45"
            >
              {submitting ? "Submitting…" : "Confirm Booking Request"}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}

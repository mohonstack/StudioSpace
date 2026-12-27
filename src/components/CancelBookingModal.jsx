"use client"

import { useEffect } from "react"

/**
 * Confirmation modal shown before cancelling a pending reservation.
 */
export default function CancelBookingModal({
  open,
  booking,
  cancelling = false,
  onClose,
  onConfirm,
}) {
  useEffect(() => {
    if (!open) return
    function onKeyDown(e) {
      if (e.key === "Escape" && !cancelling) onClose()
    }
    window.addEventListener("keydown", onKeyDown)
    return () => window.removeEventListener("keydown", onKeyDown)
  }, [open, cancelling, onClose])

  if (!open || !booking) return null

  const endLabel =
    booking.endTime ||
    `${String(
      parseInt(String(booking.startTime).slice(0, 2), 10) + (booking.hours || 1),
    ).padStart(2, "0")}:00`

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="cancel-booking-title"
      onClick={() => {
        if (!cancelling) onClose()
      }}
    >
      <div
        className="w-full max-w-md rounded-2xl border border-zinc-800 bg-zinc-900 p-6 shadow-2xl shadow-black/60"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex h-11 w-11 items-center justify-center rounded-xl border border-amber-900/60 bg-amber-950/50 text-xl text-amber-400">
          ⚠️
        </div>

        <h2
          id="cancel-booking-title"
          className="mt-4 text-xl font-semibold text-white"
        >
          Cancel this pending booking?
        </h2>
        <p className="mt-2 text-sm leading-6 text-zinc-400">
          Are you sure you want to cancel your reservation at{" "}
          <span className="font-medium text-zinc-100">
            {booking.studioName || booking.studioId}
          </span>{" "}
          on <span className="text-zinc-200">{booking.date}</span> ({booking.startTime}–
          {endLabel})?
        </p>

        <div className="mt-6 flex flex-col-reverse gap-2.5 sm:flex-row sm:justify-end">
          <button
            type="button"
            disabled={cancelling}
            onClick={onClose}
            className="h-10 rounded-lg border border-zinc-700 px-4 text-sm font-medium text-zinc-200 transition hover:bg-zinc-800 disabled:opacity-50"
          >
            Keep booking
          </button>
          <button
            type="button"
            disabled={cancelling}
            onClick={onConfirm}
            className="h-10 rounded-lg bg-red-600 px-4 text-sm font-semibold text-white transition hover:bg-red-500 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {cancelling ? "Cancelling…" : "Yes, cancel booking"}
          </button>
        </div>
      </div>
    </div>
  )
}

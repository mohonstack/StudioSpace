"use client"

/**
 * Smooth-scroll CTA that jumps to the booking sidebar/section on /studios/[id].
 */
export default function BookNowButton({ targetId = "booking-panel", className = "" }) {
  function scrollToBooking() {
    const el = document.getElementById(targetId)
    if (!el) return
    el.scrollIntoView({ behavior: "smooth", block: "start" })
    const firstInput = el.querySelector("input, button, select")
    if (firstInput && typeof firstInput.focus === "function") {
      setTimeout(() => firstInput.focus({ preventScroll: true }), 450)
    }
  }

  return (
    <button
      type="button"
      onClick={scrollToBooking}
      className={`inline-flex h-11 items-center justify-center rounded-xl bg-gradient-to-r from-violet-500 to-fuchsia-500 px-6 text-sm font-semibold text-white shadow-lg shadow-violet-900/30 transition hover:from-violet-400 hover:to-fuchsia-400 ${className}`}
    >
      Book Workspace Now
    </button>
  )
}

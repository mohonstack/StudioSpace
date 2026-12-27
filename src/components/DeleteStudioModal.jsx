"use client"

import { useEffect } from "react"

/**
 * Confirmation modal shown before permanently deleting a studio.
 */
export default function DeleteStudioModal({
  open,
  studioTitle,
  deleting = false,
  onCancel,
  onConfirm,
}) {
  useEffect(() => {
    if (!open) return
    function onKeyDown(e) {
      if (e.key === "Escape" && !deleting) onCancel()
    }
    window.addEventListener("keydown", onKeyDown)
    return () => window.removeEventListener("keydown", onKeyDown)
  }, [open, deleting, onCancel])

  if (!open) return null

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="delete-studio-title"
      onClick={() => {
        if (!deleting) onCancel()
      }}
    >
      <div
        className="w-full max-w-md rounded-2xl border border-zinc-800 bg-zinc-900 p-6 shadow-2xl shadow-black/60"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex h-11 w-11 items-center justify-center rounded-xl border border-red-900/60 bg-red-950/50 text-xl text-red-400">
          🗑️
        </div>

        <h2
          id="delete-studio-title"
          className="mt-4 text-xl font-semibold text-white"
        >
          Delete this studio?
        </h2>
        <p className="mt-2 text-sm leading-6 text-zinc-400">
          You&apos;re about to permanently remove{" "}
          <span className="font-medium text-zinc-100">
            {studioTitle || "this studio"}
          </span>{" "}
          from StudioSpace. This action cannot be undone.
        </p>

        <div className="mt-6 flex flex-col-reverse gap-2.5 sm:flex-row sm:justify-end">
          <button
            type="button"
            disabled={deleting}
            onClick={onCancel}
            className="h-10 rounded-lg border border-zinc-700 px-4 text-sm font-medium text-zinc-200 transition hover:bg-zinc-800 disabled:opacity-50"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={deleting}
            onClick={onConfirm}
            className="h-10 rounded-lg bg-red-600 px-4 text-sm font-semibold text-white transition hover:bg-red-500 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {deleting ? "Deleting…" : "Yes, delete studio"}
          </button>
        </div>
      </div>
    </div>
  )
}

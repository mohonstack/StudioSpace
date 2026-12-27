"use client"

import { useEffect, useMemo, useState } from "react"

/**
 * Interactive studio image gallery + lightbox.
 * Displays `imageUrl` plus any additional URLs in `gallery` or `images`.
 * Falls back cleanly to the studio's category gradient & emoji when no images exist.
 */
export default function StudioGallery({ studio }) {
  const images = useMemo(() => {
    const candidates = [
      studio?.imageUrl,
      ...(Array.isArray(studio?.gallery) ? studio.gallery : []),
      ...(Array.isArray(studio?.images) ? studio.images : []),
    ]
    const seen = new Set()
    const list = []
    for (const url of candidates) {
      if (typeof url !== "string") continue
      const trimmed = url.trim()
      if (!trimmed || seen.has(trimmed)) continue
      seen.add(trimmed)
      list.push(trimmed)
    }
    return list
  }, [studio])

  const [activeIndex, setActiveIndex] = useState(0)
  const [lightboxOpen, setLightboxOpen] = useState(false)

  useEffect(() => {
    if (!lightboxOpen || images.length === 0) return
    function onKeyDown(e) {
      if (e.key === "Escape") setLightboxOpen(false)
      if (e.key === "ArrowRight") {
        setActiveIndex((prev) => (prev + 1) % images.length)
      }
      if (e.key === "ArrowLeft") {
        setActiveIndex((prev) => (prev - 1 + images.length) % images.length)
      }
    }
    window.addEventListener("keydown", onKeyDown)
    return () => window.removeEventListener("keydown", onKeyDown)
  }, [lightboxOpen, images.length])

  const safeIndex = images.length > 0 ? Math.min(activeIndex, images.length - 1) : 0

  if (images.length === 0) {
    return (
      <div
        className={`relative flex h-64 items-center justify-center overflow-hidden rounded-2xl bg-gradient-to-br sm:h-80 ${
          studio?.gradient || "from-violet-600 via-fuchsia-500 to-pink-500"
        }`}
      >
        <span className="text-7xl drop-shadow-lg">{studio?.emoji || "🎙️"}</span>
        <span className="absolute left-4 top-4 rounded-full bg-black/50 px-3 py-1 text-xs font-medium text-white backdrop-blur">
          {studio?.type}
        </span>
      </div>
    )
  }

  return (
    <>
      <div className="flex flex-col gap-3">
        <div className="group relative overflow-hidden rounded-2xl border border-zinc-800 bg-zinc-900">
          <button
            type="button"
            onClick={() => setLightboxOpen(true)}
            className="block w-full cursor-zoom-in text-left"
            aria-label="Open studio gallery fullscreen"
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={images[safeIndex]}
              alt={`${studio?.name || "Studio"} — photo ${safeIndex + 1}`}
              className="h-64 w-full object-cover transition duration-300 group-hover:scale-[1.02] sm:h-80 md:h-96"
            />
          </button>

          <span className="pointer-events-none absolute left-4 top-4 rounded-full bg-black/60 px-3 py-1 text-xs font-medium text-white backdrop-blur">
            {studio?.type}
          </span>

          <button
            type="button"
            onClick={() => setLightboxOpen(true)}
            className="absolute bottom-4 right-4 rounded-full bg-black/65 px-3 py-1 text-xs font-medium text-white backdrop-blur transition hover:bg-black/85"
          >
            {images.length > 1
              ? `View gallery (${safeIndex + 1}/${images.length})`
              : "Expand photo"}
          </button>

          {images.length > 1 && (
            <>
              <button
                type="button"
                aria-label="Previous photo"
                onClick={() =>
                  setActiveIndex((prev) => (prev - 1 + images.length) % images.length)
                }
                className="absolute left-3 top-1/2 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full bg-black/60 text-white backdrop-blur transition hover:bg-black/85"
              >
                ‹
              </button>
              <button
                type="button"
                aria-label="Next photo"
                onClick={() => setActiveIndex((prev) => (prev + 1) % images.length)}
                className="absolute right-3 top-1/2 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full bg-black/60 text-white backdrop-blur transition hover:bg-black/85"
              >
                ›
              </button>
            </>
          )}
        </div>

        {images.length > 1 && (
          <div className="grid grid-cols-4 gap-2.5 sm:grid-cols-6">
            {images.map((url, idx) => (
              <button
                key={url}
                type="button"
                onClick={() => setActiveIndex(idx)}
                className={`overflow-hidden rounded-lg border transition ${
                  idx === safeIndex
                    ? "border-violet-500 ring-2 ring-violet-500/30"
                    : "border-zinc-800 opacity-75 hover:opacity-100"
                }`}
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={url}
                  alt={`${studio?.name || "Studio"} thumbnail ${idx + 1}`}
                  className="h-16 w-full object-cover"
                />
              </button>
            ))}
          </div>
        )}
      </div>

      {lightboxOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Studio photo gallery"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/90 p-4 backdrop-blur-sm"
          onClick={() => setLightboxOpen(false)}
        >
          <button
            type="button"
            onClick={() => setLightboxOpen(false)}
            aria-label="Close gallery"
            className="absolute right-4 top-4 rounded-full border border-zinc-700 bg-zinc-900/90 px-3 py-1.5 text-sm font-medium text-white hover:bg-zinc-800"
          >
            Close ✕
          </button>

          <div
            className="relative max-h-[85vh] max-w-5xl"
            onClick={(e) => e.stopPropagation()}
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={images[safeIndex]}
              alt={`${studio?.name || "Studio"} — photo ${safeIndex + 1}`}
              className="max-h-[82vh] w-auto rounded-xl object-contain"
            />
            <div className="mt-3 flex items-center justify-between text-xs text-zinc-400">
              <span>{studio?.name}</span>
              <span>
                {safeIndex + 1} / {images.length}
              </span>
            </div>

            {images.length > 1 && (
              <>
                <button
                  type="button"
                  aria-label="Previous photo"
                  onClick={() =>
                    setActiveIndex((prev) => (prev - 1 + images.length) % images.length)
                  }
                  className="absolute left-3 top-1/2 flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full bg-black/70 text-xl text-white hover:bg-black"
                >
                  ‹
                </button>
                <button
                  type="button"
                  aria-label="Next photo"
                  onClick={() => setActiveIndex((prev) => (prev + 1) % images.length)}
                  className="absolute right-3 top-1/2 flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full bg-black/70 text-xl text-white hover:bg-black"
                >
                  ›
                </button>
              </>
            )}
          </div>
        </div>
      )}
    </>
  )
}

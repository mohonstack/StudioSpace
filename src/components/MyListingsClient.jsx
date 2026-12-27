"use client"

import { useEffect, useState } from "react"
import { useRouter } from "next/navigation"
import Link from "next/link"
import { toast } from "sonner"
import DeleteStudioModal from "@/components/DeleteStudioModal"

/**
 * Displays only the authenticated user's own studios (GET /api/studios/mine).
 * Update routes to /studios/edit/[id]; delete opens a confirmation modal.
 */
export default function MyListingsClient() {
  const router = useRouter()
  const [studios, setStudios] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const [deleteTarget, setDeleteTarget] = useState(null)
  const [deleting, setDeleting] = useState(false)

  useEffect(() => {
    let alive = true
    ;(async () => {
      try {
        let res = await fetch("/api/studios/mine", { cache: "no-store" })

        if (res.status === 401) {
          const minted = await fetch("/api/token", { method: "POST" }).then(
            (r) => r.ok,
          )
          if (minted) {
            res = await fetch("/api/studios/mine", { cache: "no-store" })
          } else {
            if (alive) router.replace("/login?next=/my-listings")
            return
          }
        }

        if (res.status === 401) {
          if (alive) router.replace("/login?next=/my-listings")
          return
        }

        const data = await res.json().catch(() => ({}))
        if (!alive) return
        if (!res.ok) {
          setError(data?.message || "Could not load your listings.")
          setStudios(null)
        } else {
          setError(null)
          setStudios(Array.isArray(data.studios) ? data.studios : [])
        }
      } catch {
        if (alive) setError("Network error — please try again.")
      } finally {
        if (alive) setLoading(false)
      }
    })()

    return () => {
      alive = false
    }
  }, [router])

  async function confirmDelete() {
    if (!deleteTarget) return
    setDeleting(true)
    try {
      let res = await fetch(
        `/api/studios/${encodeURIComponent(deleteTarget.id)}`,
        { method: "DELETE" },
      )
      if (res.status === 401) {
        const minted = await fetch("/api/token", { method: "POST" }).then(
          (r) => r.ok,
        )
        if (minted) {
          res = await fetch(
            `/api/studios/${encodeURIComponent(deleteTarget.id)}`,
            { method: "DELETE" },
          )
        } else {
          router.replace("/login?next=/my-listings")
          return
        }
      }

      const data = await res.json().catch(() => ({}))
      if (!res.ok) {
        toast.error(data?.message || "Could not delete studio.")
        return
      }

      setStudios((prev) =>
        prev ? prev.filter((item) => item.id !== deleteTarget.id) : [],
      )
      toast.success(`"${deleteTarget.name}" deleted.`)
      setDeleteTarget(null)
      router.refresh()
    } catch {
      toast.error("Network error — please try again.")
    } finally {
      setDeleting(false)
    }
  }

  if (loading) {
    return (
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {[1, 2, 3].map((n) => (
          <div
            key={n}
            className="h-72 animate-pulse rounded-xl border border-zinc-800 bg-zinc-900/60"
          />
        ))}
      </div>
    )
  }

  return (
    <>
      {error && (
        <div className="mb-6 rounded-xl border border-red-800 bg-red-950/40 px-4 py-3 text-sm text-red-300">
          {error}
        </div>
      )}

      {studios !== null && studios.length === 0 && (
        <div className="rounded-2xl border border-dashed border-zinc-800 bg-zinc-900/40 px-6 py-16 text-center">
          <div className="text-4xl">🎙️</div>
          <h2 className="mt-3 text-lg font-semibold text-white">
            No studios listed yet
          </h2>
          <p className="mx-auto mt-1 max-w-md text-sm text-zinc-400">
            Publish your first recording, photo, film, podcast, dance, or rehearsal studio to start receiving bookings.
          </p>
          <Link
            href="/add-studio"
            className="mt-6 inline-flex h-10 items-center rounded-lg bg-white px-5 text-sm font-semibold text-zinc-950 transition hover:bg-zinc-200"
          >
            + Add your first studio
          </Link>
        </div>
      )}

      {studios && studios.length > 0 && (
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {studios.map((studio) => (
            <article
              key={studio.id}
              className="flex flex-col overflow-hidden rounded-xl border border-zinc-800 bg-zinc-900"
            >
              <Link
                href={`/studios/${studio.id}`}
                className={`relative flex h-44 items-center justify-center overflow-hidden bg-gradient-to-br ${
                  studio.gradient || "from-violet-600 via-fuchsia-500 to-pink-500"
                }`}
              >
                {studio.imageUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={studio.imageUrl}
                    alt={studio.name}
                    className="h-full w-full object-cover transition duration-300 hover:scale-105"
                  />
                ) : (
                  <span className="text-5xl">{studio.emoji || "🎙️"}</span>
                )}
                <span className="absolute left-3 top-3 rounded-full bg-black/55 px-2.5 py-0.5 text-xs font-medium text-white backdrop-blur">
                  {studio.type}
                </span>
              </Link>

              <div className="flex flex-1 flex-col gap-2 p-4">
                <div className="flex items-start justify-between gap-2">
                  <Link
                    href={`/studios/${studio.id}`}
                    className="line-clamp-1 font-semibold text-white hover:text-violet-300"
                  >
                    {studio.name}
                  </Link>
                  <span className="shrink-0 text-sm font-semibold text-zinc-100">
                    ${studio.pricePerHour}
                    <span className="font-normal text-zinc-400">/hr</span>
                  </span>
                </div>

                <p className="line-clamp-1 text-sm text-zinc-400">
                  {studio.location}
                </p>

                <div className="mt-1 flex flex-wrap gap-2 text-xs text-zinc-400">
                  {studio.maxCapacity !== undefined && (
                    <span className="rounded-md border border-zinc-800 bg-zinc-950/60 px-2 py-0.5">
                      Max {studio.maxCapacity} guests
                    </span>
                  )}
                  {studio.securityDeposit !== undefined && (
                    <span className="rounded-md border border-zinc-800 bg-zinc-950/60 px-2 py-0.5">
                      ${studio.securityDeposit} deposit
                    </span>
                  )}
                </div>

                <div className="mt-auto flex items-center gap-2 pt-4">
                  <Link
                    href={`/studios/edit/${studio.id}`}
                    className="flex-1 rounded-lg border border-zinc-700 px-3 py-2 text-center text-xs font-semibold text-zinc-100 transition hover:border-violet-500 hover:bg-violet-500/10"
                  >
                    Edit
                  </Link>
                  <button
                    type="button"
                    onClick={() => setDeleteTarget(studio)}
                    className="flex-1 rounded-lg border border-red-900/70 bg-red-950/30 px-3 py-2 text-xs font-semibold text-red-400 transition hover:bg-red-950/60"
                  >
                    Delete
                  </button>
                </div>
              </div>
            </article>
          ))}
        </div>
      )}

      <DeleteStudioModal
        open={Boolean(deleteTarget)}
        studioTitle={deleteTarget?.name}
        deleting={deleting}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={confirmDelete}
      />
    </>
  )
}

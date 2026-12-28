"use client"

import { useEffect, useSyncExternalStore } from "react"
import { usePathname, useRouter } from "next/navigation"
import { toast } from "sonner"
import {
  getFavoritesSnapshot,
  getServerFavoritesSnapshot,
  loadFavorites,
  subscribeFavorites,
  toggleFavorite,
} from "@/lib/favorites-store"

export default function FavoriteButton({ studio, className = "" }) {
  const router = useRouter()
  const pathname = usePathname()
  const state = useSyncExternalStore(subscribeFavorites, getFavoritesSnapshot, getServerFavoritesSnapshot)
  const saved = state.favorites.some((favorite) => favorite.id === studio.id)
  const saving = state.savingIds.includes(studio.id)

  useEffect(() => {
    void loadFavorites()
  }, [])

  async function handleClick(event) {
    event.preventDefault()
    event.stopPropagation()
    if (!state.loaded) return
    if (state.authenticated !== true) {
      if (state.authenticated === false) {
        toast.info("Sign in to save studios to your wishlist.")
        router.push(`/login?next=${encodeURIComponent(pathname || "/studios")}`)
      } else {
        toast.error("Your wishlist is unavailable right now. Try again in a moment.")
        void loadFavorites(true)
      }
      return
    }
    await toggleFavorite(studio)
  }

  return (
    <button
      type="button"
      onClick={handleClick}
      disabled={!state.loaded || saving}
      aria-pressed={saved}
      aria-label={saved ? `Remove ${studio.name} from wishlist` : `Save ${studio.name} to wishlist`}
      title={saved ? "Remove from wishlist" : "Save to wishlist"}
      className={`flex h-10 w-10 items-center justify-center rounded-full border border-white/25 bg-zinc-950/75 text-white shadow-lg backdrop-blur transition hover:scale-105 hover:border-white/60 disabled:cursor-wait disabled:opacity-70 ${className}`}
    >
      <svg viewBox="0 0 24 24" aria-hidden="true" className={`h-[19px] w-[19px] transition ${saved ? "fill-rose-400 stroke-rose-400" : "fill-none stroke-current"}`} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
        <path d="M20.8 8.8c0 5-8.8 10.1-8.8 10.1S3.2 13.8 3.2 8.8A4.6 4.6 0 0 1 12 6.4a4.6 4.6 0 0 1 8.8 2.4Z" />
      </svg>
    </button>
  )
}

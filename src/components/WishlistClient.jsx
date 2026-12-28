"use client"

import { useEffect, useSyncExternalStore } from "react"
import Link from "next/link"
import StudioCard from "@/components/StudioCard"
import { getFavoritesSnapshot, getServerFavoritesSnapshot, loadFavorites, subscribeFavorites } from "@/lib/favorites-store"

export default function WishlistClient() {
  const state = useSyncExternalStore(subscribeFavorites, getFavoritesSnapshot, getServerFavoritesSnapshot)

  useEffect(() => {
    void loadFavorites()
  }, [])

  if (!state.loaded) {
    return (
      <div aria-label="Loading saved studios" aria-busy="true" className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {[0, 1, 2].map((item) => <div key={item} className="animate-pulse overflow-hidden rounded-2xl border border-zinc-800 bg-zinc-900"><div className="h-44 bg-zinc-800" /><div className="space-y-3 p-4"><div className="h-5 w-3/4 rounded bg-zinc-800" /><div className="h-4 w-1/2 rounded bg-zinc-800/70" /><div className="mt-5 h-9 rounded-lg bg-zinc-800" /></div></div>)}
      </div>
    )
  }

  if (state.error) {
    return (
      <div className="rounded-2xl border border-rose-900/60 bg-rose-950/20 px-5 py-6" role="alert">
        <p className="font-medium text-rose-200">Your saved studios couldn’t be loaded.</p>
        <p className="mt-1 text-sm text-rose-200/70">{state.error}</p>
        <button type="button" onClick={() => void loadFavorites(true)} className="mt-4 rounded-lg border border-rose-800/70 px-3 py-2 text-sm font-medium text-rose-200 hover:bg-rose-950/50">Try again</button>
      </div>
    )
  }

  if (!state.favorites.length) {
    return (
      <div className="rounded-2xl border border-dashed border-zinc-800 bg-zinc-900/40 px-6 py-14 text-center">
        <span aria-hidden="true" className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl border border-rose-400/15 bg-rose-400/10 text-2xl text-rose-300">♡</span>
        <h2 className="mt-4 text-lg font-semibold text-white">Your shortlist starts with a heart.</h2>
        <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-zinc-400">Save studios while you browse and compare the spaces you’d like to book next.</p>
        <Link href="/studios" className="mt-5 inline-flex h-10 items-center rounded-lg bg-white px-4 text-sm font-semibold text-zinc-950 transition hover:bg-zinc-200">Explore studios</Link>
      </div>
    )
  }

  return <div className="grid items-stretch gap-5 sm:grid-cols-2 lg:grid-cols-3">{state.favorites.map((studio) => <StudioCard key={studio.id} studio={studio} />)}</div>
}

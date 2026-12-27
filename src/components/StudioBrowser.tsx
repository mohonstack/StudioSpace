"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import type { Studio } from "@/lib/data";
import StudioCard from "@/components/StudioCard";

const TYPES = [
  "All",
  "Recording",
  "Photo",
  "Film",
  "Podcast",
  "Dance",
  "Rehearsal",
] as const;

type SortOption = "rating" | "price-asc" | "price-desc" | "newest";

export default function StudioBrowser({ studios }: { studios: Studio[] }) {
  const [type, setType] = useState<(typeof TYPES)[number]>("All");
  const [query, setQuery] = useState("");
  const [sort, setSort] = useState<SortOption>("rating");

  const hasActiveFilters = type !== "All" || query.trim() !== "";

  const filtered = useMemo(() => {
    let list = studios.filter((s) => (type === "All" ? true : s.type === type));
    const q = query.trim().toLowerCase();
    if (q) {
      list = list.filter(
        (s) =>
          s.name.toLowerCase().includes(q) ||
          s.location.toLowerCase().includes(q) ||
          s.type.toLowerCase().includes(q) ||
          s.amenities.some((a) => a.toLowerCase().includes(q)),
      );
    }

    return [...list].sort((a, b) => {
      if (sort === "price-asc") return a.pricePerHour - b.pricePerHour;
      if (sort === "price-desc") return b.pricePerHour - a.pricePerHour;
      if (sort === "newest") {
        const aTime = a.createdAt ? new Date(a.createdAt).getTime() : 0;
        const bTime = b.createdAt ? new Date(b.createdAt).getTime() : 0;
        return bTime - aTime;
      }
      return b.rating - a.rating || b.reviews - a.reviews;
    });
  }, [studios, type, query, sort]);

  function clearFilters() {
    setType("All");
    setQuery("");
    setSort("rating");
  }

  return (
    <div className="flex flex-col gap-5">
      {/* Search & sort controls */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search studio title, location, category, or amenity…"
          aria-label="Search studios"
          className="h-11 flex-1 rounded-xl border border-zinc-800 bg-zinc-900 px-3.5 text-sm text-zinc-100 placeholder:text-zinc-500 focus:border-violet-500 focus:outline-none focus:ring-2 focus:ring-violet-500/20"
        />
        <select
          value={sort}
          onChange={(e) => setSort(e.target.value as SortOption)}
          aria-label="Sort studios"
          className="h-11 rounded-xl border border-zinc-800 bg-zinc-900 px-3.5 text-sm text-zinc-200 focus:border-violet-500 focus:outline-none focus:ring-2 focus:ring-violet-500/20"
        >
          <option value="rating">Highest rated</option>
          <option value="newest">Newest listed</option>
          <option value="price-asc">Price: low → high</option>
          <option value="price-desc">Price: high → low</option>
        </select>
      </div>

      {/* Category filter pills */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div
          className="flex flex-wrap gap-2"
          role="group"
          aria-label="Filter by category"
        >
          {TYPES.map((t) => {
            const count =
              t === "All"
                ? studios.length
                : studios.filter((s) => s.type === t).length;
            return (
              <button
                key={t}
                type="button"
                onClick={() => setType(t)}
                aria-pressed={type === t}
                className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-sm transition ${
                  type === t
                    ? "bg-white font-medium text-zinc-950"
                    : "border border-zinc-800 bg-zinc-900 text-zinc-300 hover:border-zinc-600"
                }`}
              >
                <span>{t}</span>
                <span
                  className={`text-xs ${
                    type === t ? "text-zinc-600" : "text-zinc-500"
                  }`}
                >
                  {count}
                </span>
              </button>
            );
          })}
        </div>

        {hasActiveFilters && (
          <button
            type="button"
            onClick={clearFilters}
            className="text-xs font-medium text-violet-400 hover:text-violet-300"
          >
            Clear filters
          </button>
        )}
      </div>

      {/* Result summary */}
      {studios.length > 0 && (
        <p className="text-xs text-zinc-500">
          Showing {filtered.length} of {studios.length}{" "}
          {studios.length === 1 ? "studio" : "studios"}
          {type !== "All" ? ` in ${type}` : ""}
          {query.trim() ? ` matching “${query.trim()}”` : ""}.
        </p>
      )}

      {/* Results or friendly empty state */}
      {studios.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-zinc-800 bg-zinc-900/40 px-6 py-20 text-center">
          <div className="text-4xl">🎙️</div>
          <h2 className="mt-3 text-lg font-semibold text-white">
            No studios available yet
          </h2>
          <p className="mx-auto mt-1 max-w-md text-sm text-zinc-400">
            There are no studios listed in the database right now. Check back soon or list your own creative space.
          </p>
          <Link
            href="/add-studio"
            className="mt-6 inline-flex h-10 items-center rounded-lg bg-white px-5 text-sm font-semibold text-zinc-950 transition hover:bg-zinc-200"
          >
            + List a studio
          </Link>
        </div>
      ) : filtered.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-zinc-800 bg-zinc-900/40 px-6 py-16 text-center">
          <div className="text-4xl">🔍</div>
          <h2 className="mt-3 text-lg font-semibold text-white">
            No studios match your filters
          </h2>
          <p className="mx-auto mt-1 max-w-md text-sm text-zinc-400">
            Try switching categories, broadening your search terms, or clearing all filters to browse everything.
          </p>
          <button
            type="button"
            onClick={clearFilters}
            className="mt-5 inline-flex h-10 items-center rounded-lg border border-zinc-700 bg-zinc-900 px-5 text-sm font-medium text-zinc-100 transition hover:bg-zinc-800"
          >
            Clear filters
          </button>
        </div>
      ) : (
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {filtered.map((studio) => (
            <StudioCard key={studio.id} studio={studio} />
          ))}
        </div>
      )}
    </div>
  );
}

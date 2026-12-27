"use client";

import { useMemo, useState } from "react";
import type { Studio } from "@/lib/data";
import StudioCard from "@/components/StudioCard";

const TYPES = ["All", "Recording", "Photo", "Film", "Podcast", "Dance", "Rehearsal"] as const;

export default function StudioBrowser({ studios }: { studios: Studio[] }) {
  const [type, setType] = useState<(typeof TYPES)[number]>("All");
  const [query, setQuery] = useState("");
  const [sort, setSort] = useState<"rating" | "price-asc" | "price-desc">("rating");

  const filtered = useMemo(() => {
    let list = studios.filter((s) => (type === "All" ? true : s.type === type));
    const q = query.trim().toLowerCase();
    if (q) {
      list = list.filter(
        (s) =>
          s.name.toLowerCase().includes(q) ||
          s.location.toLowerCase().includes(q) ||
          s.amenities.some((a) => a.toLowerCase().includes(q))
      );
    }
    return [...list].sort((a, b) =>
      sort === "rating"
        ? b.rating - a.rating
        : sort === "price-asc"
          ? a.pricePerHour - b.pricePerHour
          : b.pricePerHour - a.pricePerHour
    );
  }, [studios, type, query, sort]);

  return (
    <div className="flex flex-col gap-5">
      {/* Controls */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search name, area, amenity…"
          className="h-10 flex-1 rounded-lg border border-zinc-800 bg-zinc-900 px-3 text-sm text-zinc-100 placeholder:text-zinc-500 focus:border-violet-500 focus:outline-none"
        />
        <select
          value={sort}
          onChange={(e) => setSort(e.target.value as typeof sort)}
          className="h-10 rounded-lg border border-zinc-800 bg-zinc-900 px-3 text-sm text-zinc-200 focus:border-violet-500 focus:outline-none"
        >
          <option value="rating">Highest rated</option>
          <option value="price-asc">Price: low → high</option>
          <option value="price-desc">Price: high → low</option>
        </select>
      </div>

      <div className="flex flex-wrap gap-2">
        {TYPES.map((t) => (
          <button
            key={t}
            onClick={() => setType(t)}
            className={`rounded-full px-3.5 py-1.5 text-sm transition ${
              type === t
                ? "bg-white font-medium text-zinc-950"
                : "border border-zinc-800 bg-zinc-900 text-zinc-300 hover:border-zinc-600"
            }`}
          >
            {t}
          </button>
        ))}
      </div>

      {/* Results */}
      {filtered.length === 0 ? (
        <p className="py-16 text-center text-zinc-500">
          No studios match your filters — try clearing the search.
        </p>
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

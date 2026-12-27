"use client";

import { useState } from "react";
import type { Booking } from "@/lib/data";
import { getStudio } from "@/lib/data";

export default function BookingsLookup() {
  const [email, setEmail] = useState("");
  const [bookings, setBookings] = useState<Booking[] | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function search(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const res = await fetch(`/api/bookings?email=${encodeURIComponent(email.trim())}`);
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Search failed.");
        setBookings(null);
      } else {
        setBookings(data.bookings);
      }
    } catch {
      setError("Network error — please try again.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="flex flex-col gap-6">
      <form onSubmit={search} className="flex flex-col gap-3 sm:flex-row">
        <input
          type="email"
          required
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="you@example.com"
          className="h-11 flex-1 rounded-lg border border-zinc-800 bg-zinc-900 px-3 text-sm text-zinc-100 placeholder:text-zinc-600 focus:border-violet-500 focus:outline-none"
        />
        <button
          type="submit"
          disabled={loading}
          className="h-11 rounded-lg bg-white px-5 text-sm font-semibold text-zinc-950 hover:bg-zinc-200 disabled:opacity-50"
        >
          {loading ? "Searching…" : "Find bookings"}
        </button>
      </form>

      {error && (
        <p className="rounded-lg border border-red-800 bg-red-950/40 px-3 py-2 text-sm text-red-300">
          {error}
        </p>
      )}

      {bookings !== null && (
        <div className="flex flex-col gap-3">
          <p className="text-sm text-zinc-400">
            {bookings.length === 0
              ? "No bookings found for that email."
              : `${bookings.length} booking${bookings.length > 1 ? "s" : ""} found:`}
          </p>
          {bookings.map((b) => {
            const studio = getStudio(b.studioId);
            return (
              <div
                key={b.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-zinc-800 bg-zinc-900 p-4"
              >
                <div>
                  <div className="font-medium text-zinc-100">
                    {studio?.emoji} {studio?.name ?? b.studioId}
                  </div>
                  <div className="text-sm text-zinc-400">
                    {b.date} · {b.startTime} · {b.hours}h
                  </div>
                </div>
                <div className="text-right">
                  <div className="text-sm font-medium text-zinc-200">
                    {studio ? `$${studio.pricePerHour * b.hours}` : ""}
                  </div>
                  <div className="font-mono text-xs text-zinc-500">{b.id}</div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

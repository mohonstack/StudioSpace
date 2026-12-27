"use client";

import { useCallback, useEffect, useState } from "react";
import type { Booking, Slot } from "@/lib/data";

type Props = {
  studioId: string;
  openHour: number;
  closeHour: number;
};

function todayISO() {
  const d = new Date();
  return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
}

export default function BookingForm({ studioId, openHour, closeHour }: Props) {
  const [date, setDate] = useState(todayISO);
  const [slots, setSlots] = useState<Slot[] | null>(null);
  const [loading, setLoading] = useState(true);
  const [selected, setSelected] = useState<string | null>(null);
  const [hours, setHours] = useState(1);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [booking, setBooking] = useState<Booking | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const fetchAvailability = useCallback(async () => {
    setLoading(true);
    setSelected(null);
    try {
      const res = await fetch(`/api/studios/${studioId}/availability?date=${date}`);
      const data = await res.json();
      setSlots(data.slots ?? null);
    } catch {
      setSlots(null);
    } finally {
      setLoading(false);
    }
  }, [studioId, date]);

  useEffect(() => {
    fetchAvailability();
  }, [fetchAvailability]);

  const startHour = selected ? parseInt(selected.slice(0, 2), 10) : null;
  const maxHours = Math.min(
    12,
    startHour !== null ? (closeHour === 24 ? 24 : closeHour) - startHour : 12
  );

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (!selected) {
      setError("Pick a start time first.");
      return;
    }
    setSubmitting(true);
    try {
      const res = await fetch("/api/bookings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ studioId, date, startTime: selected, hours, name, email }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Something went wrong.");
        fetchAvailability();
      } else {
        setBooking(data.booking);
      }
    } catch {
      setError("Network error — please try again.");
    } finally {
      setSubmitting(false);
    }
  }

  if (booking) {
    return (
      <div className="rounded-xl border border-emerald-700 bg-emerald-950/40 p-6 text-center">
        <div className="text-4xl">✅</div>
        <h3 className="mt-2 text-lg font-semibold text-emerald-300">Booking confirmed!</h3>
        <p className="mt-1 text-sm text-zinc-300">
          {booking.date} at {booking.startTime} · {booking.hours}h ·{" "}
          <span className="font-mono">{booking.id}</span>
        </p>
        <p className="mt-3 text-sm text-zinc-400">
          A confirmation was saved for <span className="text-zinc-200">{booking.email}</span>.
        </p>
        <a
          href="/bookings"
          className="mt-4 inline-block rounded-lg bg-white px-4 py-2 text-sm font-semibold text-zinc-950 hover:bg-zinc-200"
        >
          View my bookings
        </a>
      </div>
    );
  }

  return (
    <form onSubmit={submit} className="flex flex-col gap-5">
      <div>
        <label className="mb-1.5 block text-sm font-medium text-zinc-300">Date</label>
        <input
          type="date"
          value={date}
          min={todayISO()}
          onChange={(e) => setDate(e.target.value)}
          className="h-10 w-full rounded-lg border border-zinc-800 bg-zinc-900 px-3 text-sm text-zinc-100 focus:border-violet-500 focus:outline-none"
        />
      </div>

      <div>
        <label className="mb-1.5 block text-sm font-medium text-zinc-300">
          Start time <span className="text-zinc-500">({openHour}:00–{closeHour}:00)</span>
        </label>
        {loading ? (
          <p className="text-sm text-zinc-500">Loading availability…</p>
        ) : !slots || slots.length === 0 ? (
          <p className="text-sm text-zinc-500">No slots for this date.</p>
        ) : (
          <div className="grid grid-cols-4 gap-2 sm:grid-cols-6">
            {slots.map((slot) => (
              <button
                key={slot.time}
                type="button"
                disabled={!slot.available}
                onClick={() => {
                  setSelected(slot.time);
                  setHours((h) => Math.min(h, 12));
                }}
                className={`rounded-md border px-2 py-2 text-xs font-medium transition ${
                  selected === slot.time
                    ? "border-violet-500 bg-violet-600 text-white"
                    : slot.available
                      ? "border-zinc-700 bg-zinc-900 text-zinc-200 hover:border-zinc-500"
                      : "cursor-not-allowed border-zinc-800 bg-zinc-900/40 text-zinc-600 line-through"
                }`}
              >
                {slot.time}
              </button>
            ))}
          </div>
        )}
      </div>

      <div>
        <label className="mb-1.5 block text-sm font-medium text-zinc-300">Duration</label>
        <select
          value={hours}
          onChange={(e) => setHours(Number(e.target.value))}
          disabled={!selected}
          className="h-10 w-full rounded-lg border border-zinc-800 bg-zinc-900 px-3 text-sm text-zinc-100 focus:border-violet-500 focus:outline-none disabled:opacity-50"
        >
          {Array.from({ length: maxHours }, (_, i) => i + 1).map((h) => (
            <option key={h} value={h}>
              {h} hour{h > 1 ? "s" : ""}
            </option>
          ))}
        </select>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label className="mb-1.5 block text-sm font-medium text-zinc-300">Your name</label>
          <input
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Jane Doe"
            className="h-10 w-full rounded-lg border border-zinc-800 bg-zinc-900 px-3 text-sm text-zinc-100 placeholder:text-zinc-600 focus:border-violet-500 focus:outline-none"
          />
        </div>
        <div>
          <label className="mb-1.5 block text-sm font-medium text-zinc-300">Email</label>
          <input
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="jane@example.com"
            className="h-10 w-full rounded-lg border border-zinc-800 bg-zinc-900 px-3 text-sm text-zinc-100 placeholder:text-zinc-600 focus:border-violet-500 focus:outline-none"
          />
        </div>
      </div>

      {error && (
        <p className="rounded-lg border border-red-800 bg-red-950/40 px-3 py-2 text-sm text-red-300">
          {error}
        </p>
      )}

      <button
        type="submit"
        disabled={submitting || !selected}
        className="h-11 rounded-lg bg-white text-sm font-semibold text-zinc-950 transition hover:bg-zinc-200 disabled:cursor-not-allowed disabled:opacity-40"
      >
        {submitting ? "Booking…" : selected ? `Book ${selected} · ${hours}h` : "Select a time"}
      </button>
    </form>
  );
}

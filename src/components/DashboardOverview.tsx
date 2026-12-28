"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import StatusBadge from "@/components/StatusBadge";
import { apiFetch } from "@/lib/api-client";

type Booking = {
  _id: string;
  studioId: string;
  studioName?: string;
  date: string;
  startTime: string;
  hours: number;
  status?: string;
  totalPrice?: number;
};

type Listing = {
  id: string;
  name: string;
  type?: string;
  location?: string;
  imageUrl?: string;
  gradient?: string;
  emoji?: string;
  status?: string;
};

type DashboardData = { bookings: Booking[]; listings: Listing[] };

function localDateString() {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
}

function formatDate(date: string) {
  const parsed = new Date(`${date}T12:00:00`);
  return Number.isNaN(parsed.getTime())
    ? date
    : parsed.toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" });
}

function DashboardSkeleton() {
  return (
    <div aria-label="Loading dashboard" aria-busy="true" className="animate-pulse space-y-8">
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {[0, 1, 2, 3].map((item) => <div key={item} className="h-32 rounded-2xl border border-zinc-800 bg-zinc-900/60" />)}
      </div>
      <div className="grid gap-6 lg:grid-cols-2">
        {[0, 1].map((item) => <div key={item} className="h-[330px] rounded-2xl border border-zinc-800 bg-zinc-900/60" />)}
      </div>
    </div>
  );
}

async function fetchDashboardData(onUnauthorized: () => void): Promise<DashboardData | null> {
  const [bookingResponse, listingResponse] = await Promise.all([
    apiFetch("/api/bookings"),
    apiFetch("/api/studios/mine"),
  ]);
  if (bookingResponse.status === 401 || listingResponse.status === 401) {
    onUnauthorized();
    return null;
  }

  const [bookingData, listingData] = await Promise.all([
    bookingResponse.json().catch(() => ({})),
    listingResponse.json().catch(() => ({})),
  ]);
  if (!bookingResponse.ok || !listingResponse.ok) {
    throw new Error(bookingData?.message || listingData?.message || "We couldn’t load your dashboard.");
  }
  return {
    bookings: Array.isArray(bookingData.bookings) ? bookingData.bookings : [],
    listings: Array.isArray(listingData.studios) ? listingData.studios : [],
  };
}

export default function DashboardOverview() {
  const router = useRouter();
  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadDashboard = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const result = await fetchDashboardData(() => router.replace("/login?next=/dashboard"));
      if (result) setData(result);
    } catch (loadError) {
      const message = loadError instanceof Error ? loadError.message : "We couldn’t load your dashboard.";
      setError(message);
      toast.error(message);
    } finally {
      setLoading(false);
    }
  }, [router]);

  useEffect(() => {
    let active = true;
    void fetchDashboardData(() => router.replace("/login?next=/dashboard"))
      .then((result) => { if (active && result) setData(result); })
      .catch((loadError: unknown) => {
        if (!active) return;
        const message = loadError instanceof Error ? loadError.message : "We couldn’t load your dashboard.";
        setError(message);
        toast.error(message);
      })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [router]);

  const stats = useMemo(() => {
    if (!data) return [];
    const today = localDateString();
    const activeBookings = data.bookings.filter((booking) => !["cancelled", "canceled"].includes(String(booking.status).toLowerCase()));
    const upcoming = activeBookings.filter((booking) => booking.date >= today);
    const pending = data.bookings.filter((booking) => String(booking.status).toLowerCase() === "pending");
    return [
      { label: "Upcoming sessions", value: upcoming.length, note: "Your next creative hours", icon: "◷", tone: "text-violet-300 bg-violet-400/10", href: "/my-bookings" },
      { label: "Pending requests", value: pending.length, note: "Waiting for a response", icon: "◌", tone: "text-amber-300 bg-amber-400/10", href: "/my-bookings" },
      { label: "All bookings", value: data.bookings.length, note: "Across your sessions", icon: "▤", tone: "text-sky-300 bg-sky-400/10", href: "/my-bookings" },
      { label: "Your listings", value: data.listings.length, note: "Spaces in the community", icon: "◈", tone: "text-emerald-300 bg-emerald-400/10", href: "/my-listings" },
    ];
  }, [data]);

  if (loading) return <DashboardSkeleton />;

  if (error || !data) {
    return (
      <div className="rounded-2xl border border-rose-900/60 bg-rose-950/20 p-6" role="alert">
        <h2 className="font-semibold text-rose-200">Your dashboard couldn’t load</h2>
        <p className="mt-1 text-sm text-rose-200/70">{error || "Please try again in a moment."}</p>
        <button type="button" onClick={() => void loadDashboard()} className="mt-4 rounded-lg border border-rose-800/70 px-3.5 py-2 text-sm font-medium text-rose-200 transition hover:bg-rose-950/50">Try again</button>
      </div>
    );
  }

  const today = localDateString();
  const upcomingBookings = data.bookings
    .filter((booking) => booking.date >= today && !["cancelled", "canceled"].includes(String(booking.status).toLowerCase()))
    .sort((a, b) => `${a.date}${a.startTime}`.localeCompare(`${b.date}${b.startTime}`));
  const recentBookings = upcomingBookings.length
    ? upcomingBookings.slice(0, 3)
    : [...data.bookings].sort((a, b) => `${b.date}${b.startTime}`.localeCompare(`${a.date}${a.startTime}`)).slice(0, 3);
  const recentListings = data.listings.slice(0, 3);

  return (
    <div className="space-y-8">
      <section aria-label="Account statistics" className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {stats.map((stat) => <Link key={stat.label} href={stat.href} className="group rounded-2xl border border-zinc-800 bg-zinc-900/60 p-5 transition hover:-translate-y-0.5 hover:border-zinc-600 hover:bg-zinc-900">
          <div className="flex items-center justify-between gap-3">
            <span className="text-sm font-medium text-zinc-400">{stat.label}</span>
            <span aria-hidden="true" className={`flex h-9 w-9 items-center justify-center rounded-xl text-lg ${stat.tone}`}>{stat.icon}</span>
          </div>
          <div className="mt-4 flex items-end justify-between gap-2">
            <span className="text-3xl font-semibold tracking-tight text-white">{stat.value}</span>
            <span className="pb-1 text-xs text-zinc-500 group-hover:text-zinc-300">View →</span>
          </div>
          <p className="mt-1 text-xs text-zinc-500">{stat.note}</p>
        </Link>)}
      </section>

      <div className="grid items-start gap-5 xl:grid-cols-2">
        <section className="flex min-h-[365px] flex-col rounded-2xl border border-zinc-800 bg-zinc-900/40 p-4 sm:p-5" aria-labelledby="dashboard-bookings-heading">
          <div className="mb-4 flex items-center justify-between gap-3">
            <div><p className="text-xs font-medium uppercase tracking-[0.16em] text-violet-300">On your calendar</p><h2 id="dashboard-bookings-heading" className="mt-1 text-lg font-semibold text-white">Recent bookings</h2></div>
            <Link href="/my-bookings" className="text-xs font-semibold text-zinc-400 hover:text-white">All bookings <span aria-hidden="true">→</span></Link>
          </div>
          {recentBookings.length ? <div className="grid flex-1 gap-2.5">
            {recentBookings.map((booking) => <Link key={booking._id} href={`/studios/${booking.studioId}`} className="flex min-h-[82px] items-center justify-between gap-3 rounded-xl border border-zinc-800/80 bg-zinc-950/40 px-3.5 py-3 transition hover:border-zinc-700">
              <div className="min-w-0"><p className="truncate text-sm font-semibold text-zinc-100">{booking.studioName || booking.studioId}</p><p className="mt-1 text-xs text-zinc-500">{formatDate(booking.date)} · {booking.startTime} · {booking.hours}h</p></div>
              <StatusBadge status={booking.status || "Pending"} />
            </Link>)}
          </div> : <div className="flex flex-1 flex-col items-center justify-center rounded-xl border border-dashed border-zinc-800 px-5 py-8 text-center">
            <span aria-hidden="true" className="text-3xl text-violet-300">◷</span><p className="mt-3 text-sm font-medium text-white">Your calendar is open.</p><p className="mt-1 max-w-xs text-xs leading-5 text-zinc-500">Book a studio to see your upcoming sessions here.</p><Link href="/studios" className="mt-4 rounded-lg bg-white px-3.5 py-2 text-xs font-semibold text-zinc-950 hover:bg-zinc-200">Explore studios</Link>
          </div>}
        </section>

        <section className="flex min-h-[365px] flex-col rounded-2xl border border-zinc-800 bg-zinc-900/40 p-4 sm:p-5" aria-labelledby="dashboard-listings-heading">
          <div className="mb-4 flex items-center justify-between gap-3">
            <div><p className="text-xs font-medium uppercase tracking-[0.16em] text-emerald-300">Your creative spaces</p><h2 id="dashboard-listings-heading" className="mt-1 text-lg font-semibold text-white">Studio listings</h2></div>
            <Link href="/my-listings" className="text-xs font-semibold text-zinc-400 hover:text-white">Manage <span aria-hidden="true">→</span></Link>
          </div>
          {recentListings.length ? <div className="grid flex-1 gap-2.5">
            {recentListings.map((listing) => <Link key={listing.id} href={`/studios/${listing.id}`} className="flex min-h-[82px] items-center gap-3 rounded-xl border border-zinc-800/80 bg-zinc-950/40 p-2.5 transition hover:border-zinc-700">
              <div className={`flex h-[62px] w-[76px] shrink-0 items-center justify-center overflow-hidden rounded-lg bg-gradient-to-br ${listing.gradient || "from-violet-600 via-fuchsia-500 to-pink-500"}`}>
                {listing.imageUrl ? <span role="img" aria-label={`${listing.name} cover image`} className="h-full w-full bg-cover bg-center" style={{ backgroundImage: `url("${listing.imageUrl}")` }} /> : <span className="text-2xl" aria-hidden="true">{listing.emoji || "◈"}</span>}
              </div>
              <div className="min-w-0 flex-1"><p className="truncate text-sm font-semibold text-zinc-100">{listing.name}</p><p className="mt-1 truncate text-xs text-zinc-500">{listing.type || "Studio"}{listing.location ? ` · ${listing.location}` : ""}</p></div>
              <StatusBadge status={listing.status || "Published"} />
            </Link>)}
          </div> : <div className="flex flex-1 flex-col items-center justify-center rounded-xl border border-dashed border-zinc-800 px-5 py-8 text-center">
            <span aria-hidden="true" className="text-3xl text-emerald-300">◈</span><p className="mt-3 text-sm font-medium text-white">Your first listing starts here.</p><p className="mt-1 max-w-xs text-xs leading-5 text-zinc-500">Share your space with creators looking for somewhere to make.</p><Link href="/add-studio" className="mt-4 rounded-lg bg-white px-3.5 py-2 text-xs font-semibold text-zinc-950 hover:bg-zinc-200">Add a studio</Link>
          </div>}
        </section>
      </div>
    </div>
  );
}

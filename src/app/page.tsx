import Link from "next/link";
import { fetchStudios } from "@/lib/studios-api";
import StudioCard from "@/components/StudioCard";

export const instant = false;

export default async function Home() {
  const { studios } = await fetchStudios();
  const featured = studios.slice(0, 3);

  return (
    <div className="flex flex-1 flex-col">
      {/* Hero */}
      <section className="relative overflow-hidden border-b border-zinc-800">
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top_right,rgba(139,92,246,0.25),transparent_55%),radial-gradient(ellipse_at_bottom_left,rgba(236,72,153,0.18),transparent_55%)]" />
        <div className="relative mx-auto w-full max-w-6xl px-4 py-20 sm:py-28">
          <p className="mb-3 text-sm font-medium uppercase tracking-widest text-violet-400">
            Studios, on demand
          </p>
          <h1 className="max-w-2xl text-4xl font-semibold leading-tight tracking-tight text-white sm:text-5xl">
            Book the perfect studio by the hour.
          </h1>
          <p className="mt-4 max-w-xl text-lg leading-8 text-zinc-400">
            Recording, photo, film, podcast and rehearsal spaces — live availability, instant
            confirmation, no phone calls.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Link
              href="/studios"
              className="rounded-lg bg-white px-5 py-3 text-sm font-semibold text-zinc-950 hover:bg-zinc-200"
            >
              Browse studios
            </Link>
            <Link
              href="/my-bookings"
              className="rounded-lg border border-zinc-700 px-5 py-3 text-sm font-semibold text-zinc-200 hover:bg-zinc-900"
            >
              View my bookings
            </Link>
          </div>
        </div>
      </section>

      {/* Stats */}
      <section className="border-b border-zinc-800 bg-zinc-900/50">
        <div className="mx-auto grid w-full max-w-6xl grid-cols-2 gap-6 px-4 py-8 sm:grid-cols-4">
          {[
            ["6+", "Studios"],
            ["24/7", "Access options"],
            ["4.8★", "Average rating"],
            ["< 1 min", "Confirmation"],
          ].map(([value, label]) => (
            <div key={label}>
              <div className="text-2xl font-semibold text-white">{value}</div>
              <div className="text-sm text-zinc-400">{label}</div>
            </div>
          ))}
        </div>
      </section>

      {/* Featured */}
      <section className="mx-auto w-full max-w-6xl px-4 py-14">
        <div className="mb-6 flex items-end justify-between">
          <div>
            <h2 className="text-2xl font-semibold text-white">Featured studios</h2>
            <p className="mt-1 text-sm text-zinc-400">Top-rated spaces ready to book today.</p>
          </div>
          <Link href="/studios" className="text-sm font-medium text-violet-400 hover:text-violet-300">
            View all →
          </Link>
        </div>
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {featured.map((studio) => (
            <StudioCard key={studio.id} studio={studio} />
          ))}
        </div>
      </section>
    </div>
  );
}

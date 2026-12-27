import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getStudio } from "@/lib/data";
import { StudioCover } from "@/components/StudioCard";
import BookingForm from "@/components/BookingForm";

export const metadata: Metadata = {
  title: "Studio details — StudioSpace",
};

// Dynamic route: reads `params` per request, so allow blocking navigation.
export const instant = false;

export default async function StudioDetailPage({
  params,
}: PageProps<"/studios/[id]">) {
  const { id } = await params;
  const studio = getStudio(id);
  if (!studio) notFound();

  return (
    <div className="mx-auto w-full max-w-6xl flex-1 px-4 py-10">
      <Link href="/studios" className="text-sm text-zinc-400 hover:text-zinc-200">
        ← All studios
      </Link>

      <div className="mt-4 grid gap-8 lg:grid-cols-[1fr_400px]">
        {/* Details */}
        <div>
          <StudioCover studio={studio} className="h-56 rounded-xl sm:h-72" />

          <div className="mt-6 flex flex-wrap items-start justify-between gap-3">
            <div>
              <h1 className="text-3xl font-semibold tracking-tight text-white">{studio.name}</h1>
              <p className="mt-1 text-zinc-400">
                {studio.type} · {studio.location}
              </p>
            </div>
            <div className="text-right">
              <div className="text-amber-400">★ {studio.rating}</div>
              <div className="text-sm text-zinc-500">{studio.reviews} reviews</div>
            </div>
          </div>

          <p className="mt-4 leading-7 text-zinc-300">{studio.description}</p>

          <div className="mt-6">
            <h2 className="mb-2 text-sm font-semibold uppercase tracking-wide text-zinc-500">
              Amenities
            </h2>
            <div className="flex flex-wrap gap-2">
              {studio.amenities.map((a) => (
                <span
                  key={a}
                  className="rounded-full border border-zinc-800 bg-zinc-900 px-3 py-1 text-sm text-zinc-300"
                >
                  {a}
                </span>
              ))}
            </div>
          </div>

          <div className="mt-6 rounded-xl border border-zinc-800 bg-zinc-900/60 p-4 text-sm text-zinc-400">
            <span className="font-semibold text-zinc-200">Hours:</span> {studio.openHour}:00 –{" "}
            {studio.closeHour === 24 ? "24:00 (24/7)" : `${studio.closeHour}:00`} ·{" "}
            <span className="font-semibold text-zinc-200">${studio.pricePerHour}/hour</span>
          </div>
        </div>

        {/* Booking card */}
        <aside className="h-fit rounded-xl border border-zinc-800 bg-zinc-900 p-6 lg:sticky lg:top-20">
          <div className="mb-4 flex items-baseline justify-between">
            <h2 className="text-lg font-semibold text-white">Book this studio</h2>
            <span className="text-lg font-semibold text-white">
              ${studio.pricePerHour}
              <span className="text-sm font-normal text-zinc-400">/hr</span>
            </span>
          </div>
          <BookingForm
            studioId={studio.id}
            openHour={studio.openHour}
            closeHour={studio.closeHour}
          />
        </aside>
      </div>
    </div>
  );
}

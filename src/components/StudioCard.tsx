import Link from "next/link";
import type { Studio } from "@/lib/data";

export function StudioCover({
  studio,
  className = "",
}: {
  studio: Studio;
  className?: string;
}) {
  return (
    <div
      className={`relative flex items-center justify-center overflow-hidden bg-gradient-to-br ${studio.gradient || "from-violet-600 via-fuchsia-500 to-pink-500"} ${className}`}
    >
      {studio.imageUrl ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={studio.imageUrl}
          alt={studio.name}
          className="h-full w-full object-cover transition duration-300 group-hover:scale-105"
        />
      ) : (
        <span className="text-6xl drop-shadow-lg transition duration-300 group-hover:scale-110">
          {studio.emoji || "🎙️"}
        </span>
      )}
      <span className="absolute left-3 top-3 rounded-full bg-black/55 px-2.5 py-0.5 text-xs font-medium text-white backdrop-blur">
        {studio.type}
      </span>
      <span className="absolute right-3 top-3 rounded-full bg-black/55 px-2.5 py-0.5 text-xs font-semibold text-amber-300 backdrop-blur">
        {studio.reviews > 0 ? `★ ${studio.rating}` : "New"}
      </span>
    </div>
  );
}

export default function StudioCard({ studio }: { studio: Studio }) {
  return (
    <article className="group flex flex-col overflow-hidden rounded-2xl border border-zinc-800 bg-zinc-900 transition hover:border-zinc-600 hover:shadow-xl hover:shadow-black/30">
      <Link href={`/studios/${studio.id}`} className="block">
        <StudioCover studio={studio} className="h-44" />
      </Link>

      <div className="flex flex-1 flex-col gap-2.5 p-4">
        <div className="flex items-start justify-between gap-2">
          <Link
            href={`/studios/${studio.id}`}
            className="line-clamp-1 text-base font-semibold text-zinc-100 transition group-hover:text-white"
          >
            {studio.name}
          </Link>
          <span className="shrink-0 text-sm font-semibold text-white">
            ${studio.pricePerHour}
            <span className="font-normal text-zinc-400">/hr</span>
          </span>
        </div>

        <p className="line-clamp-1 text-sm text-zinc-400">{studio.location}</p>

        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-zinc-500">
          <span>
            {studio.reviews > 0
              ? `★ ${studio.rating} (${studio.reviews} ${studio.reviews === 1 ? "review" : "reviews"})`
              : "No reviews yet"}
          </span>
          {studio.maxCapacity !== undefined && (
            <span>· Up to {studio.maxCapacity} guests</span>
          )}
        </div>

        <div className="mt-auto pt-3">
          <Link
            href={`/studios/${studio.id}`}
            className="inline-flex h-9 w-full items-center justify-center rounded-lg border border-zinc-700 bg-zinc-950/60 text-sm font-medium text-zinc-100 transition hover:border-violet-500 hover:bg-violet-600 hover:text-white"
          >
            View Details
          </Link>
        </div>
      </div>
    </article>
  );
}

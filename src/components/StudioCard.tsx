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
          className="h-full w-full object-cover"
        />
      ) : (
        <span className="text-6xl drop-shadow-lg">{studio.emoji || "🎙️"}</span>
      )}
      <span className="absolute left-3 top-3 rounded-full bg-black/50 px-2.5 py-0.5 text-xs font-medium text-white backdrop-blur">
        {studio.type}
      </span>
    </div>
  );
}

export default function StudioCard({ studio }: { studio: Studio }) {
  return (
    <Link
      href={`/studios/${studio.id}`}
      className="group flex flex-col overflow-hidden rounded-xl border border-zinc-800 bg-zinc-900 transition hover:border-zinc-600 hover:shadow-lg"
    >
      <StudioCover studio={studio} className="h-40" />
      <div className="flex flex-1 flex-col gap-2 p-4">
        <div className="flex items-start justify-between gap-2">
          <h3 className="font-semibold text-zinc-100 group-hover:text-white">
            {studio.name}
          </h3>
          <span className="shrink-0 text-sm text-amber-400">
            {studio.reviews > 0 ? `★ ${studio.rating}` : "New"}
          </span>
        </div>
        <p className="text-sm text-zinc-400">{studio.location}</p>
        <div className="mt-auto flex items-center justify-between pt-2 text-sm">
          <span className="text-zinc-500">
            {studio.reviews > 0
              ? `${studio.reviews} reviews`
              : studio.maxCapacity
                ? `Up to ${studio.maxCapacity} guests`
                : "New listing"}
          </span>
          <span className="font-semibold text-zinc-100">
            ${studio.pricePerHour}
            <span className="font-normal text-zinc-400">/hr</span>
          </span>
        </div>
      </div>
    </Link>
  );
}

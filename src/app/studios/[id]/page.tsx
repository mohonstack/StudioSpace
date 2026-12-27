import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { fetchStudio } from "@/lib/studios-api";
import { getSessionUser } from "@/lib/require-user";
import { StudioCover } from "@/components/StudioCard";
import BookingForm from "@/components/BookingForm";

export const metadata: Metadata = {
  title: "Studio details — StudioSpace",
};

// Dynamic route: reads `params` and live studio data per request.
export const instant = false;

export default async function StudioDetailPage({
  params,
}: PageProps<"/studios/[id]">) {
  const { id } = await params;
  const [studio, user] = await Promise.all([
    fetchStudio(id),
    getSessionUser(),
  ]);
  if (!studio) notFound();

  const isOwner = Boolean(
    user &&
      ((studio.ownerId && String(studio.ownerId) === String(user.id)) ||
        (studio.hostEmail && studio.hostEmail === user.email)),
  );

  return (
    <div className="mx-auto w-full max-w-6xl flex-1 px-4 py-10">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link href="/studios" className="text-sm text-zinc-400 hover:text-zinc-200">
          ← All studios
        </Link>
        {isOwner && (
          <Link
            href={`/studios/edit/${studio.id}`}
            className="inline-flex h-9 items-center rounded-lg border border-violet-500/50 bg-violet-500/10 px-3.5 text-xs font-semibold text-violet-200 transition hover:bg-violet-500/20"
          >
            Edit listing
          </Link>
        )}
      </div>

      <div className="mt-4 grid gap-8 lg:grid-cols-[1fr_400px]">
        {/* Details */}
        <div>
          <StudioCover studio={studio} className="h-56 rounded-xl sm:h-72" />

          <div className="mt-6 flex flex-wrap items-start justify-between gap-3">
            <div>
              <h1 className="text-3xl font-semibold tracking-tight text-white">
                {studio.name}
              </h1>
              <p className="mt-1 text-zinc-400">
                {studio.type} · {studio.location}
              </p>
            </div>
            <div className="text-right">
              <div className="text-amber-400">
                {studio.reviews > 0 ? `★ ${studio.rating}` : "New"}
              </div>
              <div className="text-sm text-zinc-500">
                {studio.reviews > 0 ? `${studio.reviews} reviews` : "No reviews yet"}
              </div>
            </div>
          </div>

          <p className="mt-4 whitespace-pre-line leading-7 text-zinc-300">
            {studio.description}
          </p>

          {(studio.maxCapacity !== undefined ||
            studio.securityDeposit !== undefined ||
            studio.hostName) && (
            <div className="mt-6 grid gap-3 sm:grid-cols-3">
              {studio.maxCapacity !== undefined && (
                <div className="rounded-xl border border-zinc-800 bg-zinc-900/60 p-3.5">
                  <div className="text-xs text-zinc-500">Max capacity</div>
                  <div className="mt-0.5 font-semibold text-zinc-100">
                    {studio.maxCapacity} guests
                  </div>
                </div>
              )}
              {studio.securityDeposit !== undefined && (
                <div className="rounded-xl border border-zinc-800 bg-zinc-900/60 p-3.5">
                  <div className="text-xs text-zinc-500">Security deposit</div>
                  <div className="mt-0.5 font-semibold text-zinc-100">
                    ${studio.securityDeposit}
                  </div>
                </div>
              )}
              {studio.hostName && (
                <div className="rounded-xl border border-zinc-800 bg-zinc-900/60 p-3.5">
                  <div className="text-xs text-zinc-500">Hosted by</div>
                  <div className="mt-0.5 truncate font-semibold text-zinc-100">
                    {studio.hostName}
                  </div>
                </div>
              )}
            </div>
          )}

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
            <span className="font-semibold text-zinc-200">Hours:</span>{" "}
            {studio.openHour}:00 –{" "}
            {studio.closeHour === 24 ? "24:00 (24/7)" : `${studio.closeHour}:00`}{" "}
            ·{" "}
            <span className="font-semibold text-zinc-200">
              ${studio.pricePerHour}/hour
            </span>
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

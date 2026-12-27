import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { fetchStudio } from "@/lib/studios-api";
import { getSessionUser } from "@/lib/require-user";
import StudioGallery from "@/components/StudioGallery";
import BookNowButton from "@/components/BookNowButton";
import StudioReviews from "@/components/StudioReviews";
import BookingForm from "@/components/BookingForm";

export const metadata: Metadata = {
  title: "Studio details — StudioSpace",
};

// Dynamic route: reads `params` and live studio data from MongoDB per request.
export const instant = false;

export default async function StudioDetailPage({
  params,
}: PageProps<"/studios/[id]">) {
  const { id } = await params;
  const [studio, user] = await Promise.all([fetchStudio(id), getSessionUser()]);
  if (!studio) notFound();

  const isOwner = Boolean(
    user &&
      ((studio.ownerId && String(studio.ownerId) === String(user.id)) ||
        (studio.hostEmail && studio.hostEmail === user.email)),
  );

  const openLabel = `${String(studio.openHour).padStart(2, "0")}:00`;
  const closeLabel =
    studio.closeHour === 24
      ? "24:00 (24/7)"
      : `${String(studio.closeHour).padStart(2, "0")}:00`;

  const hostDisplayName = studio.hostName || "StudioSpace Host";
  const hostBadge = studio.hostName ? "Verified host" : "StudioSpace catalog";

  const specs = [
    { label: "Category", value: studio.type },
    { label: "Hourly rate", value: `$${studio.pricePerHour}/hr` },
    {
      label: "Security deposit",
      value:
        studio.securityDeposit !== undefined
          ? studio.securityDeposit > 0
            ? `$${studio.securityDeposit}`
            : "None ($0)"
          : "Not specified",
    },
    {
      label: "Max capacity",
      value:
        studio.maxCapacity !== undefined
          ? `${studio.maxCapacity} ${studio.maxCapacity === 1 ? "guest" : "guests"}`
          : "Contact host",
    },
    { label: "Operating hours", value: `${openLabel} – ${closeLabel}` },
    { label: "Location", value: studio.location },
  ];

  const serializableStudio = {
    id: studio.id,
    name: studio.name,
    type: studio.type,
    pricePerHour: studio.pricePerHour,
    securityDeposit: studio.securityDeposit ?? 0,
    maxCapacity: studio.maxCapacity ?? 50,
    openHour: studio.openHour,
    closeHour: studio.closeHour,
  };

  const sessionUserSummary = user
    ? {
        id: String(user.id),
        name: user.name || "",
        email: user.email || "",
      }
    : null;

  return (
    <div className="mx-auto w-full max-w-6xl flex-1 px-4 py-10">
      {/* Top breadcrumb + owner action */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          href="/studios"
          className="text-sm text-zinc-400 transition hover:text-zinc-200"
        >
          ← Back to all studios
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

      {/* Main layout */}
      <div className="mt-5 grid gap-8 lg:grid-cols-[1fr_390px]">
        {/* Left column */}
        <div className="flex flex-col gap-8">
          {/* Interactive gallery */}
          <StudioGallery studio={studio} />

          {/* Title & primary CTA */}
          <div className="flex flex-col gap-4 border-b border-zinc-800 pb-6 sm:flex-row sm:items-start sm:justify-between">
            <div>
              <div className="flex flex-wrap items-center gap-2 text-xs">
                <span className="rounded-full border border-violet-500/40 bg-violet-500/15 px-2.5 py-0.5 font-medium text-violet-200">
                  {studio.type}
                </span>
                <span className="text-amber-400">
                  {studio.reviews > 0
                    ? `★ ${studio.rating} (${studio.reviews} ${studio.reviews === 1 ? "review" : "reviews"})`
                    : "New listing"}
                </span>
              </div>
              <h1 className="mt-2.5 text-3xl font-semibold tracking-tight text-white sm:text-4xl">
                {studio.name}
              </h1>
              <p className="mt-1.5 text-sm text-zinc-400">{studio.location}</p>
            </div>

            <div className="flex shrink-0 flex-col items-start gap-2 sm:items-end">
              <div className="text-2xl font-semibold text-white">
                ${studio.pricePerHour}
                <span className="text-sm font-normal text-zinc-400">/hr</span>
              </div>
              <BookNowButton
                studio={serializableStudio}
                currentUser={sessionUserSummary}
              />
            </div>
          </div>

          {/* Overview */}
          <section>
            <h2 className="text-xl font-semibold text-white">About this space</h2>
            <p className="mt-2.5 whitespace-pre-line leading-7 text-zinc-300">
              {studio.description}
            </p>
          </section>

          {/* Full studio specifications */}
          <section className="rounded-2xl border border-zinc-800 bg-zinc-900/50 p-5 sm:p-6">
            <h2 className="text-xl font-semibold text-white">
              Studio specifications
            </h2>
            <dl className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {specs.map((spec) => (
                <div
                  key={spec.label}
                  className="rounded-xl border border-zinc-800 bg-zinc-950/60 p-3.5"
                >
                  <dt className="text-xs font-medium uppercase tracking-wide text-zinc-500">
                    {spec.label}
                  </dt>
                  <dd className="mt-1 text-sm font-semibold text-zinc-100">
                    {spec.value}
                  </dd>
                </div>
              ))}
            </dl>
          </section>

          {/* Amenities */}
          <section>
            <h2 className="text-xl font-semibold text-white">Amenities</h2>
            {studio.amenities.length === 0 ? (
              <p className="mt-2 text-sm text-zinc-500">
                No amenities listed for this studio yet.
              </p>
            ) : (
              <div className="mt-3 flex flex-wrap gap-2">
                {studio.amenities.map((amenity) => (
                  <span
                    key={amenity}
                    className="rounded-full border border-zinc-800 bg-zinc-900 px-3.5 py-1.5 text-sm text-zinc-200"
                  >
                    {amenity}
                  </span>
                ))}
              </div>
            )}
          </section>

          {/* Host information */}
          <section className="rounded-2xl border border-zinc-800 bg-zinc-900/50 p-5 sm:p-6">
            <h2 className="text-xl font-semibold text-white">Host information</h2>
            <div className="mt-4 flex flex-wrap items-center justify-between gap-4">
              <div className="flex items-center gap-3.5">
                <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-violet-500 to-fuchsia-500 text-lg font-semibold text-white">
                  {hostDisplayName.charAt(0).toUpperCase()}
                </span>
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-semibold text-white">
                      {hostDisplayName}
                    </span>
                    <span className="rounded-full border border-emerald-800/70 bg-emerald-950/50 px-2 py-0.5 text-[11px] font-medium text-emerald-300">
                      {hostBadge}
                    </span>
                  </div>
                  <p className="mt-0.5 text-xs text-zinc-400">
                    {studio.hostEmail
                      ? studio.hostEmail
                      : "Official StudioSpace managed studio"}
                  </p>
                </div>
              </div>

              {isOwner && (
                <Link
                  href={`/studios/edit/${studio.id}`}
                  className="rounded-lg border border-zinc-700 px-3.5 py-1.5 text-xs font-medium text-zinc-200 hover:bg-zinc-800"
                >
                  Manage studio
                </Link>
              )}
            </div>
          </section>

          {/* Reviews (MongoDB-backed) */}
          <StudioReviews
            studioId={studio.id}
            initialReviews={studio.reviewItems ?? []}
            initialRating={studio.rating ?? 0}
            initialCount={studio.reviews ?? 0}
            currentUser={
              user
                ? {
                    id: String(user.id),
                    name: user.name || "",
                  }
                : null
            }
            isOwner={isOwner}
          />
        </div>

        {/* Right column — sticky booking card */}
        <aside
          id="booking-panel"
          className="h-fit scroll-mt-20 rounded-2xl border border-zinc-800 bg-zinc-900 p-6 lg:sticky lg:top-20"
        >
          <div className="mb-4 flex items-baseline justify-between border-b border-zinc-800 pb-4">
            <div>
              <h2 className="text-lg font-semibold text-white">
                Book this workspace
              </h2>
              <p className="text-xs text-zinc-500">
                Instant confirmation · live slots
              </p>
            </div>
            <span className="text-xl font-semibold text-white">
              ${studio.pricePerHour}
              <span className="text-sm font-normal text-zinc-400">/hr</span>
            </span>
          </div>

          <BookingForm
            studioId={studio.id}
            openHour={studio.openHour}
            closeHour={studio.closeHour}
          />

          {studio.securityDeposit !== undefined && studio.securityDeposit > 0 && (
            <p className="mt-4 rounded-lg border border-zinc-800 bg-zinc-950/60 px-3 py-2 text-xs text-zinc-400">
              Refundable security deposit:{" "}
              <span className="font-semibold text-zinc-200">
                ${studio.securityDeposit}
              </span>
            </p>
          )}
        </aside>
      </div>
    </div>
  );
}

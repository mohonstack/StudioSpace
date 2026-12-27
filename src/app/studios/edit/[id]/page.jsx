import Link from "next/link"
import { notFound } from "next/navigation"
import { requireUser } from "@/lib/require-user"
import { fetchStudio } from "@/lib/studios-api"
import StudioForm from "@/components/StudioForm"

export const metadata = {
  title: "Edit studio — StudioSpace",
}

// Private dynamic route: checks session & ownership per request.
export const instant = false

export default async function EditStudioPage({ params }) {
  const { id } = await params
  const user = await requireUser({ next: `/studios/edit/${id}` })
  const studio = await fetchStudio(id)

  if (!studio) notFound()

  const isOwner =
    (studio.ownerId && String(studio.ownerId) === String(user.id)) ||
    (studio.hostEmail && studio.hostEmail === user.email)

  if (!isOwner) {
    return (
      <div className="mx-auto flex w-full max-w-xl flex-1 flex-col items-center justify-center px-4 py-20 text-center">
        <div className="flex h-14 w-14 items-center justify-center rounded-2xl border border-red-900/60 bg-red-950/40 text-2xl">
          🔒
        </div>
        <h1 className="mt-5 text-2xl font-semibold text-white">
          Only the owner can edit this studio
        </h1>
        <p className="mt-2 text-sm leading-6 text-zinc-400">
          You&apos;re signed in as{" "}
          <span className="text-zinc-200">{user.email}</span>, which does not
          own <span className="text-zinc-200">{studio.name}</span>.
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-3">
          <Link
            href="/my-listings"
            className="inline-flex h-10 items-center rounded-lg bg-white px-4 text-sm font-semibold text-zinc-950 hover:bg-zinc-200"
          >
            Go to my listings
          </Link>
          <Link
            href={`/studios/${studio.id}`}
            className="inline-flex h-10 items-center rounded-lg border border-zinc-700 px-4 text-sm font-medium text-zinc-200 hover:bg-zinc-900"
          >
            View studio
          </Link>
        </div>
      </div>
    )
  }

  // Strip MongoDB ObjectId serialization quirks before passing to Client Component.
  const serializableStudio = {
    id: studio.id,
    name: studio.name,
    type: studio.type,
    location: studio.location,
    pricePerHour: studio.pricePerHour,
    securityDeposit: studio.securityDeposit ?? 0,
    maxCapacity: studio.maxCapacity ?? 4,
    imageUrl: studio.imageUrl ?? "",
    amenities: Array.isArray(studio.amenities) ? studio.amenities : [],
    description: studio.description ?? "",
    openHour: studio.openHour ?? 8,
    closeHour: studio.closeHour ?? 22,
    hostName: studio.hostName ?? user.name ?? "",
    hostEmail: studio.hostEmail ?? user.email ?? "",
  }

  return (
    <div className="mx-auto w-full max-w-3xl flex-1 px-4 py-10">
      <div className="mb-6">
        <Link
          href="/my-listings"
          className="text-sm text-zinc-400 hover:text-zinc-200"
        >
          ← My listings
        </Link>
        <h1 className="mt-3 text-3xl font-semibold tracking-tight text-white">
          Edit studio
        </h1>
        <p className="mt-1 text-zinc-400">
          Update details for <span className="text-zinc-200">{studio.name}</span>.
        </p>
      </div>

      <StudioForm
        mode="edit"
        initialStudio={serializableStudio}
        host={{
          id: user.id,
          name: user.name || "",
          email: user.email || "",
        }}
      />
    </div>
  )
}

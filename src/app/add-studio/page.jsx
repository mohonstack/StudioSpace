import Link from "next/link"
import { requireUser } from "@/lib/require-user"
import StudioForm from "@/components/StudioForm"

export const metadata = {
  title: "Add studio — StudioSpace",
}

// Private page: reads session cookie per request.
export const instant = false

export default async function AddStudioPage() {
  const user = await requireUser({ next: "/add-studio" })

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
          Add a studio
        </h1>
        <p className="mt-1 text-zinc-400">
          List your space with pricing, deposit, capacity, ImgBB cover photo, and amenities.
        </p>
      </div>

      <StudioForm
        mode="create"
        host={{
          id: user.id,
          name: user.name || "",
          email: user.email || "",
        }}
      />
    </div>
  )
}

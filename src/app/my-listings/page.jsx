import Link from "next/link"
import { requireUser } from "@/lib/require-user"
import MyListingsClient from "@/components/MyListingsClient"

export const metadata = {
  title: "My listings — StudioSpace",
}

// Private page: reads session cookie per request.
export const instant = false

export default async function MyListingsPage() {
  await requireUser({ next: "/my-listings" })

  return (
    <div className="mx-auto w-full max-w-7xl flex-1 px-4 py-8 sm:px-6 sm:py-11 lg:px-8">
      <div className="mb-7 flex flex-wrap items-end justify-between gap-4 sm:mb-9">
        <div>
          <h1 className="text-3xl font-semibold tracking-tight text-white">
            My listings
          </h1>
          <p className="mt-1 text-zinc-400">
            Manage only the studios listed under your account.
          </p>
        </div>

        <Link
          href="/add-studio"
          className="inline-flex h-10 items-center rounded-lg bg-white px-4 text-sm font-semibold text-zinc-950 transition hover:bg-zinc-200"
        >
          + Add studio
        </Link>
      </div>

      <MyListingsClient />
    </div>
  )
}

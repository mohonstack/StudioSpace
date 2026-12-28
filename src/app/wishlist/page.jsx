import { requireUser } from "@/lib/require-user"
import WishlistClient from "@/components/WishlistClient"

export const metadata = { title: "Saved studios — StudioSpace" }
export const instant = false

export default async function WishlistPage() {
  await requireUser({ next: "/wishlist" })

  return (
    <div className="mx-auto w-full max-w-6xl flex-1 px-4 py-9 sm:px-6 sm:py-12">
      <div className="mb-7">
        <p className="text-xs font-semibold uppercase tracking-[0.18em] text-rose-300">Keep the good ones close</p>
        <h1 className="mt-2 text-3xl font-semibold tracking-tight text-white sm:text-4xl">Saved studios</h1>
        <p className="mt-2 text-sm text-zinc-400">Your shortlist of spaces for the next idea.</p>
      </div>
      <WishlistClient />
    </div>
  )
}

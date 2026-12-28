import Link from "next/link";
import { requireUser } from "@/lib/require-user";
import DashboardOverview from "@/components/DashboardOverview";

export const metadata = { title: "Dashboard — StudioSpace" };
export const instant = false;

export default async function DashboardPage() {
  const user = await requireUser({ next: "/dashboard" });
  const firstName = user?.name?.trim().split(/\s+/)[0] || "creator";

  return (
    <div className="mx-auto w-full max-w-7xl flex-1 px-4 py-8 sm:px-6 sm:py-11 lg:px-8">
      <div className="mb-7 flex flex-wrap items-end justify-between gap-4 sm:mb-9">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-violet-300">Your creative home base</p>
          <h1 className="mt-2 text-3xl font-semibold tracking-tight text-white sm:text-4xl">Welcome back, {firstName}.</h1>
          <p className="mt-2 text-sm text-zinc-400 sm:text-base">Here’s what’s happening with your sessions and spaces.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link href="/studios" className="inline-flex h-10 items-center rounded-xl border border-zinc-700 px-4 text-sm font-medium text-zinc-200 transition hover:border-zinc-500 hover:bg-zinc-900">Explore studios</Link>
          <Link href="/add-studio" className="inline-flex h-10 items-center rounded-xl bg-white px-4 text-sm font-semibold text-zinc-950 transition hover:bg-zinc-200">+ Add a studio</Link>
        </div>
      </div>
      <DashboardOverview />
    </div>
  );
}

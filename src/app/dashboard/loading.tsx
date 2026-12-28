export default function DashboardLoading() {
  return (
    <div className="mx-auto w-full max-w-7xl flex-1 animate-pulse px-4 py-8 sm:px-6 sm:py-11 lg:px-8" aria-label="Loading dashboard">
      <div className="mb-8"><div className="h-3 w-40 rounded bg-zinc-800" /><div className="mt-3 h-9 w-72 max-w-full rounded-lg bg-zinc-800" /><div className="mt-3 h-4 w-96 max-w-full rounded bg-zinc-900" /></div>
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">{[0, 1, 2, 3].map((item) => <div key={item} className="h-32 rounded-2xl border border-zinc-800 bg-zinc-900/60" />)}</div>
      <div className="mt-6 grid gap-5 xl:grid-cols-2">{[0, 1].map((item) => <div key={item} className="h-[365px] rounded-2xl border border-zinc-800 bg-zinc-900/60" />)}</div>
    </div>
  );
}

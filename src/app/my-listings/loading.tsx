export default function MyListingsLoading() {
  return (
    <div className="mx-auto w-full max-w-7xl flex-1 animate-pulse px-4 py-8 sm:px-6 sm:py-11 lg:px-8" aria-label="Loading your studio listings">
      <div className="mb-8 flex items-end justify-between gap-4"><div><div className="h-9 w-48 rounded-lg bg-zinc-800" /><div className="mt-3 h-4 w-80 max-w-full rounded bg-zinc-900" /></div><div className="h-10 w-32 rounded-xl bg-zinc-800" /></div>
      <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">{[0, 1, 2].map((item) => <div key={item} className="overflow-hidden rounded-2xl border border-zinc-800 bg-zinc-900"><div className="h-48 bg-zinc-800" /><div className="space-y-3 p-4"><div className="h-5 w-3/4 rounded bg-zinc-800" /><div className="h-4 w-1/2 rounded bg-zinc-800/70" /><div className="mt-5 flex gap-2"><div className="h-9 flex-1 rounded-lg bg-zinc-800" /><div className="h-9 flex-1 rounded-lg bg-zinc-800" /></div></div></div>)}</div>
    </div>
  );
}

export default function StudioDetailLoading() {
  return (
    <div className="mx-auto w-full max-w-6xl flex-1 px-4 py-10">
      <div className="h-4 w-36 animate-pulse rounded bg-zinc-800" />

      <div className="mt-5 grid gap-8 lg:grid-cols-[1fr_390px]">
        <div className="flex flex-col gap-8">
          <div className="h-72 animate-pulse rounded-2xl bg-zinc-800 sm:h-80 md:h-96" />

          <div className="flex flex-col gap-3 border-b border-zinc-800 pb-6">
            <div className="h-5 w-32 animate-pulse rounded-full bg-zinc-800" />
            <div className="h-9 w-72 animate-pulse rounded-lg bg-zinc-800" />
            <div className="h-4 w-48 animate-pulse rounded bg-zinc-900" />
          </div>

          <div className="space-y-2.5">
            <div className="h-6 w-40 animate-pulse rounded bg-zinc-800" />
            <div className="h-4 w-full animate-pulse rounded bg-zinc-900" />
            <div className="h-4 w-5/6 animate-pulse rounded bg-zinc-900" />
          </div>

          <div className="grid gap-3 rounded-2xl border border-zinc-800 bg-zinc-900/50 p-6 sm:grid-cols-3">
            {[1, 2, 3, 4, 5, 6].map((i) => (
              <div key={i} className="h-16 animate-pulse rounded-xl bg-zinc-800/70" />
            ))}
          </div>

          <div className="h-44 animate-pulse rounded-2xl border border-zinc-800 bg-zinc-900/50" />
        </div>

        <aside className="h-96 animate-pulse rounded-2xl border border-zinc-800 bg-zinc-900" />
      </div>
    </div>
  );
}

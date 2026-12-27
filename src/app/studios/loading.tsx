export default function StudiosLoading() {
  return (
    <div className="mx-auto w-full max-w-6xl flex-1 px-4 py-10">
      <div className="mb-6">
        <div className="h-9 w-52 animate-pulse rounded-lg bg-zinc-800" />
        <div className="mt-2 h-4 w-72 animate-pulse rounded bg-zinc-900" />
      </div>

      {/* Controls skeleton */}
      <div className="flex flex-col gap-3 sm:flex-row">
        <div className="h-11 flex-1 animate-pulse rounded-xl bg-zinc-900" />
        <div className="h-11 w-full animate-pulse rounded-xl bg-zinc-900 sm:w-44" />
      </div>

      {/* Category pills skeleton */}
      <div className="mt-5 flex flex-wrap gap-2">
        {[1, 2, 3, 4, 5, 6, 7].map((i) => (
          <div
            key={i}
            className="h-8 w-24 animate-pulse rounded-full bg-zinc-900"
          />
        ))}
      </div>

      {/* Responsive card grid skeleton */}
      <div className="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {[1, 2, 3, 4, 5, 6].map((i) => (
          <div
            key={i}
            className="overflow-hidden rounded-2xl border border-zinc-800 bg-zinc-900"
          >
            <div className="h-44 animate-pulse bg-zinc-800" />
            <div className="flex flex-col gap-3 p-4">
              <div className="flex items-center justify-between gap-2">
                <div className="h-5 w-40 animate-pulse rounded bg-zinc-800" />
                <div className="h-5 w-16 animate-pulse rounded bg-zinc-800" />
              </div>
              <div className="h-4 w-48 animate-pulse rounded bg-zinc-800/70" />
              <div className="h-3.5 w-32 animate-pulse rounded bg-zinc-800/50" />
              <div className="mt-2 h-9 w-full animate-pulse rounded-lg bg-zinc-800/80" />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

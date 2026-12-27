export default function MyBookingsLoading() {
  return (
    <div className="mx-auto w-full max-w-4xl flex-1 px-4 py-10">
      <div className="mb-6">
        <div className="h-9 w-48 animate-pulse rounded-lg bg-zinc-800" />
        <div className="mt-2 h-4 w-80 animate-pulse rounded bg-zinc-900" />
      </div>

      <div className="mb-5 flex flex-wrap gap-2">
        {[1, 2, 3, 4, 5].map((i) => (
          <div
            key={i}
            className="h-7 w-24 animate-pulse rounded-full bg-zinc-900"
          />
        ))}
      </div>

      <div className="flex flex-col gap-3">
        {[1, 2, 3].map((i) => (
          <div
            key={i}
            className="h-28 animate-pulse rounded-2xl border border-zinc-800 bg-zinc-900/60"
          />
        ))}
      </div>
    </div>
  )
}

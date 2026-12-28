import Link from "next/link";

export default function NotFound() {
  return (
    <main className="relative isolate flex flex-1 items-center justify-center overflow-hidden px-4 py-20 text-center">
      <div aria-hidden="true" className="pointer-events-none absolute left-1/2 top-1/2 z-0 h-[28rem] w-[28rem] -translate-x-1/2 -translate-y-1/2 rounded-full bg-violet-600/10 blur-3xl" />
      <div className="relative z-10 max-w-xl">
        <div aria-hidden="true" className="mx-auto flex h-20 w-20 items-center justify-center rounded-[1.75rem] border border-violet-400/20 bg-violet-400/10 text-4xl text-violet-200">◉</div>
        <p className="mt-7 text-xs font-semibold uppercase tracking-[0.24em] text-violet-300">Off the call sheet</p>
        <h1 className="mt-3 text-4xl font-semibold tracking-tight text-white sm:text-5xl">This space isn’t here.</h1>
        <p className="mx-auto mt-4 max-w-md text-sm leading-6 text-zinc-400 sm:text-base">The page may have moved, or the link may have missed its mark. Let’s find you another creative space.</p>
        <div className="mt-7 flex flex-wrap justify-center gap-3">
          <Link href="/studios" className="inline-flex h-11 items-center rounded-xl bg-white px-5 text-sm font-semibold text-zinc-950 transition hover:bg-zinc-200">Explore studios</Link>
          <Link href="/" className="inline-flex h-11 items-center rounded-xl border border-zinc-700 px-5 text-sm font-medium text-zinc-200 transition hover:bg-zinc-900">Back to home</Link>
        </div>
      </div>
    </main>
  );
}

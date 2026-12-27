import Link from "next/link";

export default function StudioNotFound() {
  return (
    <div className="mx-auto flex w-full max-w-xl flex-1 flex-col items-center justify-center px-4 py-24 text-center">
      <div className="text-5xl">🎙️</div>
      <h1 className="mt-4 text-3xl font-semibold text-white">Studio not found</h1>
      <p className="mt-2 text-sm leading-6 text-zinc-400">
        This studio may have been removed by its host or the link might be incorrect.
      </p>
      <Link
        href="/studios"
        className="mt-6 inline-flex h-10 items-center rounded-lg bg-white px-5 text-sm font-semibold text-zinc-950 transition hover:bg-zinc-200"
      >
        Browse all studios
      </Link>
    </div>
  );
}

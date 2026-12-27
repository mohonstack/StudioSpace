import type { Metadata } from "next";
import { fetchStudios } from "@/lib/studios-api";
import StudioBrowser from "@/components/StudioBrowser";

export const metadata: Metadata = {
  title: "Browse studios — StudioSpace",
};

// Live catalog from MongoDB via Express API.
export const instant = false;

export default async function StudiosPage() {
  const { studios, error } = await fetchStudios();

  return (
    <div className="mx-auto w-full max-w-6xl flex-1 px-4 py-10">
      <div className="mb-6">
        <h1 className="text-3xl font-semibold tracking-tight text-white">
          Browse studios
        </h1>
        <p className="mt-1 text-zinc-400">
          {studios.length} {studios.length === 1 ? "space" : "spaces"} available — filter by type, price or amenities.
        </p>
      </div>
      {error && (
        <p className="mb-6 rounded-xl border border-amber-800/70 bg-amber-950/30 px-4 py-3 text-sm text-amber-300">
          {error} Make sure the Express API server is running.
        </p>
      )}
      <StudioBrowser studios={studios} />
    </div>
  );
}

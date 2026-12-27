import type { Metadata } from "next";
import { getStudios } from "@/lib/data";
import StudioBrowser from "@/components/StudioBrowser";

export const metadata: Metadata = {
  title: "Browse studios — StudioSpace",
};

export default function StudiosPage() {
  const studios = getStudios();

  return (
    <div className="mx-auto w-full max-w-6xl flex-1 px-4 py-10">
      <div className="mb-6">
        <h1 className="text-3xl font-semibold tracking-tight text-white">Browse studios</h1>
        <p className="mt-1 text-zinc-400">
          {studios.length} spaces available — filter by type, price or amenities.
        </p>
      </div>
      <StudioBrowser studios={studios} />
    </div>
  );
}

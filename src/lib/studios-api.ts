import type { Studio } from "@/lib/data";

const EXPRESS_API_URL = (
  process.env.EXPRESS_API_URL || "http://localhost:5000"
).replace(/\/$/, "");

/**
 * Fetches the live studio catalog from the Express API (MongoDB).
 * Uses `cache: "no-store"` so newly created, updated, or deleted studios
 * are reflected immediately.
 */
export async function fetchStudios(): Promise<{
  studios: Studio[];
  error: string | null;
}> {
  try {
    const res = await fetch(`${EXPRESS_API_URL}/api/studios?limit=100`, {
      cache: "no-store",
    });
    if (!res.ok) {
      return {
        studios: [],
        error: "Could not load studios from the API server.",
      };
    }
    const data = await res.json();
    return {
      studios: Array.isArray(data?.studios) ? data.studios : [],
      error: null,
    };
  } catch {
    return {
      studios: [],
      error: "API server is unavailable right now.",
    };
  }
}

/**
 * Fetches a single studio by slug `id` or MongoDB `_id` from Express (MongoDB).
 */
export async function fetchStudio(id: string): Promise<Studio | null> {
  try {
    const res = await fetch(
      `${EXPRESS_API_URL}/api/studios/${encodeURIComponent(id)}`,
      { cache: "no-store" },
    );
    if (!res.ok) return null;
    const data = await res.json();
    return data?.studio ?? null;
  } catch {
    return null;
  }
}

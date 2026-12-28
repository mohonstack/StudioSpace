import { apiFetch } from "@/lib/api-client";
import { toast } from "sonner";

let snapshot = {
  favorites: [],
  loaded: false,
  authenticated: null,
  savingIds: [],
  error: null,
};
const serverSnapshot = { favorites: [], loaded: false, authenticated: null, savingIds: [], error: null };
let pendingLoad = null;
const listeners = new Set();

function publish(update) {
  snapshot = { ...snapshot, ...update };
  listeners.forEach((listener) => listener());
}

export function subscribeFavorites(listener) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function getFavoritesSnapshot() {
  return snapshot;
}

export function getServerFavoritesSnapshot() {
  return serverSnapshot;
}

export async function loadFavorites(force = false) {
  if ((snapshot.loaded && !force) || pendingLoad) return pendingLoad;
  publish({ error: null });
  pendingLoad = (async () => {
    try {
      const response = await apiFetch("/api/users/me/favorites");
      if (response.status === 401) {
        publish({ loaded: true, authenticated: false, favorites: [], error: null });
        return;
      }
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data?.message || "Could not load saved studios.");
      publish({
        loaded: true,
        authenticated: true,
        favorites: Array.isArray(data.favorites) ? data.favorites : [],
        error: null,
      });
    } catch (error) {
      const message = error instanceof Error ? error.message : "Could not load saved studios.";
      publish({ loaded: true, authenticated: null, favorites: [], error: message });
      toast.error(message);
    } finally {
      pendingLoad = null;
    }
  })();
  return pendingLoad;
}

export async function toggleFavorite(studio) {
  const studioId = String(studio?.id || "");
  if (!studioId) return false;
  if (snapshot.savingIds.includes(studioId)) return false;

  const isSaved = snapshot.favorites.some((item) => item.id === studioId);
  publish({ savingIds: [...snapshot.savingIds, studioId] });
  try {
    const response = await apiFetch(
      isSaved
        ? `/api/users/me/favorites/${encodeURIComponent(studioId)}`
        : "/api/users/me/favorites",
      isSaved
        ? { method: "DELETE" }
        : {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ studioId }),
          },
    );
    if (response.status === 401) {
      publish({ authenticated: false });
      return false;
    }
    const data = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(data?.message || "Could not update saved studios.");

    const favorites = isSaved
      ? snapshot.favorites.filter((item) => item.id !== studioId)
      : [...snapshot.favorites, studio];
    publish({ favorites, loaded: true, authenticated: true });
    toast.success(isSaved ? "Removed from your wishlist." : "Saved to your wishlist.");
    return true;
  } catch (error) {
    toast.error(error instanceof Error ? error.message : "Could not update your wishlist.");
    return false;
  } finally {
    publish({ savingIds: snapshot.savingIds.filter((id) => id !== studioId) });
  }
}

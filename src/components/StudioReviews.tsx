"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import type { StudioReview } from "@/lib/data";

type CurrentUser = {
  id: string;
  name: string;
} | null;

type StudioReviewsProps = {
  studioId: string;
  initialReviews?: StudioReview[];
  initialRating?: number;
  initialCount?: number;
  currentUser?: CurrentUser;
  isOwner?: boolean;
};

async function fetchWithJwtRetry(url: string, options?: RequestInit) {
  let res = await fetch(url, options);
  if (res.status === 401) {
    const refreshed = await fetch("/api/token", { method: "POST" }).then(
      (r) => r.ok,
    );
    if (refreshed) {
      res = await fetch(url, options);
    }
  }
  return res;
}

function formatDate(raw: string | null) {
  if (!raw) return "";
  const date = new Date(raw);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleDateString("en-US", {
    year: "numeric",
    month: "short",
    day: "numeric",
  });
}

function Stars({ value }: { value: number }) {
  return (
    <span
      className="inline-flex items-center gap-0.5 text-amber-400"
      aria-label={`${value} out of 5 stars`}
    >
      {[1, 2, 3, 4, 5].map((star) => (
        <span
          key={star}
          className={star <= value ? "text-amber-400" : "text-zinc-700"}
        >
          ★
        </span>
      ))}
    </span>
  );
}

/**
 * MongoDB-backed studio reviews section.
 * Displays stored reviews, star breakdown, and lets signed-in non-owners
 * post or delete their own review.
 */
export default function StudioReviews({
  studioId,
  initialReviews = [],
  initialRating = 0,
  initialCount = 0,
  currentUser = null,
  isOwner = false,
}: StudioReviewsProps) {
  const router = useRouter();
  const [reviews, setReviews] = useState<StudioReview[]>(
    Array.isArray(initialReviews) ? initialReviews : [],
  );
  const [rating, setRating] = useState<number>(Number(initialRating) || 0);
  const [totalCount, setTotalCount] = useState<number>(
    Number(initialCount) || 0,
  );

  const [selectedStars, setSelectedStars] = useState(5);
  const [comment, setComment] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const hasAlreadyReviewed = useMemo(() => {
    if (!currentUser?.id) return false;
    return reviews.some((r) => String(r.userId) === String(currentUser.id));
  }, [reviews, currentUser]);

  const breakdown = useMemo(() => {
    const counts: Record<number, number> = { 5: 0, 4: 0, 3: 0, 2: 0, 1: 0 };
    for (const item of reviews) {
      const s = Math.round(Number(item.rating));
      if (counts[s] !== undefined) counts[s]++;
    }
    return [5, 4, 3, 2, 1].map((stars) => ({
      stars,
      count: counts[stars],
      pct:
        reviews.length > 0
          ? Math.round((counts[stars] / reviews.length) * 100)
          : 0,
    }));
  }, [reviews]);

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const trimmed = comment.trim();
    if (trimmed.length < 5) {
      toast.error("Please write at least 5 characters for your review.");
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetchWithJwtRetry(
        `/api/studios/${encodeURIComponent(studioId)}/reviews`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ rating: selectedStars, comment: trimmed }),
        },
      );

      if (res.status === 401) {
        toast.error("Please sign in to post a review.");
        router.push(`/login?next=${encodeURIComponent(`/studios/${studioId}`)}`);
        return;
      }

      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        toast.error(data?.message || "Could not post review.");
        return;
      }

      setReviews((prev) => [data.review as StudioReview, ...prev]);
      setRating(Number(data.rating) || selectedStars);
      setTotalCount(Number(data.count) || reviews.length + 1);
      setComment("");
      setSelectedStars(5);
      toast.success("Review posted. Thanks for your feedback!");
      router.refresh();
    } catch {
      toast.error("Network error — please try again.");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleDelete(reviewId: string) {
    setDeletingId(reviewId);
    try {
      const res = await fetchWithJwtRetry(
        `/api/studios/${encodeURIComponent(studioId)}/reviews/${encodeURIComponent(reviewId)}`,
        { method: "DELETE" },
      );
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        toast.error(data?.message || "Could not delete review.");
        return;
      }

      setReviews((prev) => prev.filter((item) => item.id !== reviewId));
      setRating(Number(data.rating) || 0);
      setTotalCount(Number(data.count) || 0);
      toast.success("Review deleted.");
      router.refresh();
    } catch {
      toast.error("Network error — please try again.");
    } finally {
      setDeletingId(null);
    }
  }

  return (
    <section
      id="reviews"
      className="rounded-2xl border border-zinc-800 bg-zinc-900/50 p-5 sm:p-6"
    >
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-zinc-800 pb-5">
        <div>
          <h2 className="text-xl font-semibold text-white">Reviews</h2>
          <p className="mt-1 text-sm text-zinc-400">
            Verified feedback from creators who used this space.
          </p>
        </div>

        <div className="flex items-baseline gap-2">
          <span className="text-3xl font-semibold text-white">
            {totalCount > 0 ? rating.toFixed(1) : "—"}
          </span>
          <div className="text-xs text-zinc-400">
            <div className="text-amber-400">★</div>
            <div>
              {totalCount} {totalCount === 1 ? "review" : "reviews"}
            </div>
          </div>
        </div>
      </div>

      {/* Star breakdown (only when actual review items exist) */}
      {reviews.length > 0 && (
        <div className="mt-5 grid gap-2 sm:max-w-sm">
          {breakdown.map((row) => (
            <div key={row.stars} className="flex items-center gap-3 text-xs">
              <span className="w-8 text-zinc-400">{row.stars} ★</span>
              <div className="h-2 flex-1 overflow-hidden rounded-full bg-zinc-800">
                <div
                  className="h-full rounded-full bg-amber-400"
                  style={{ width: `${row.pct}%` }}
                />
              </div>
              <span className="w-6 text-right text-zinc-500">{row.count}</span>
            </div>
          ))}
        </div>
      )}

      {/* Review form / status banner */}
      <div className="mt-6">
        {!currentUser ? (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-zinc-800 bg-zinc-950/60 px-4 py-3.5 text-sm">
            <span className="text-zinc-400">
              Sign in to share a rating and review for this studio.
            </span>
            <Link
              href={`/login?next=${encodeURIComponent(`/studios/${studioId}`)}`}
              className="rounded-lg bg-white px-4 py-1.5 text-xs font-semibold text-zinc-950 hover:bg-zinc-200"
            >
              Sign in to review
            </Link>
          </div>
        ) : isOwner ? (
          <p className="rounded-xl border border-zinc-800 bg-zinc-950/60 px-4 py-3 text-xs text-zinc-500">
            As the host of this studio, you can&apos;t leave a review on your own listing.
          </p>
        ) : hasAlreadyReviewed ? (
          <p className="rounded-xl border border-emerald-900/60 bg-emerald-950/30 px-4 py-3 text-xs text-emerald-300">
            You&apos;ve already shared a review for this studio. You can delete it below if needed.
          </p>
        ) : (
          <form
            onSubmit={handleSubmit}
            className="flex flex-col gap-3 rounded-xl border border-zinc-800 bg-zinc-950/60 p-4"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-sm font-medium text-zinc-200">
                Leave a review
              </span>
              <div
                className="flex items-center gap-1"
                role="radiogroup"
                aria-label="Star rating"
              >
                {[1, 2, 3, 4, 5].map((star) => (
                  <button
                    key={star}
                    type="button"
                    aria-label={`${star} star${star > 1 ? "s" : ""}`}
                    aria-checked={selectedStars === star}
                    role="radio"
                    onClick={() => setSelectedStars(star)}
                    className={`text-2xl leading-none transition ${
                      star <= selectedStars
                        ? "text-amber-400 hover:scale-110"
                        : "text-zinc-700 hover:text-zinc-500"
                    }`}
                  >
                    ★
                  </button>
                ))}
              </div>
            </div>

            <textarea
              rows={3}
              value={comment}
              onChange={(e) => setComment(e.target.value)}
              maxLength={1000}
              placeholder="Share what stood out — acoustics, lighting, gear, cleanliness, or host communication…"
              className="w-full rounded-lg border border-zinc-700 bg-zinc-900 p-3 text-sm text-zinc-100 placeholder:text-zinc-500 focus:border-violet-500 focus:outline-none focus:ring-2 focus:ring-violet-500/20"
            />

            <div className="flex items-center justify-between gap-3">
              <span className="text-xs text-zinc-500">
                {comment.trim().length}/1000
              </span>
              <button
                type="submit"
                disabled={submitting}
                className="h-9 rounded-lg bg-white px-4 text-xs font-semibold text-zinc-950 transition hover:bg-zinc-200 disabled:opacity-50"
              >
                {submitting ? "Posting…" : "Post review"}
              </button>
            </div>
          </form>
        )}
      </div>

      {/* Review list or friendly empty state */}
      <div className="mt-6 flex flex-col gap-3">
        {reviews.length === 0 ? (
          <div className="rounded-xl border border-dashed border-zinc-800 px-4 py-10 text-center">
            <div className="text-2xl">💬</div>
            <p className="mt-2 text-sm font-medium text-zinc-300">
              No reviews yet
            </p>
            <p className="mt-1 text-xs text-zinc-500">
              {totalCount > 0
                ? "Individual written reviews have not been submitted for this catalog listing yet."
                : "Be the first creator to review this studio."}
            </p>
          </div>
        ) : (
          reviews.map((review) => {
            const canDelete =
              currentUser?.id && String(review.userId) === String(currentUser.id);
            return (
              <article
                key={review.id}
                className="rounded-xl border border-zinc-800 bg-zinc-950/50 p-4"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-violet-600/30 text-sm font-semibold text-violet-200">
                      {(review.userName || "?").charAt(0).toUpperCase()}
                    </span>
                    <div>
                      <div className="text-sm font-medium text-zinc-100">
                        {review.userName}
                      </div>
                      <div className="flex items-center gap-2 text-xs text-zinc-500">
                        <Stars value={review.rating} />
                        {review.createdAt && (
                          <span>· {formatDate(review.createdAt)}</span>
                        )}
                      </div>
                    </div>
                  </div>

                  {canDelete && (
                    <button
                      type="button"
                      disabled={deletingId === review.id}
                      onClick={() => handleDelete(review.id)}
                      className="text-xs text-red-400 hover:text-red-300 disabled:opacity-50"
                    >
                      {deletingId === review.id ? "Deleting…" : "Delete"}
                    </button>
                  )}
                </div>

                <p className="mt-3 whitespace-pre-line text-sm leading-6 text-zinc-300">
                  {review.comment}
                </p>
              </article>
            );
          })
        )}
      </div>
    </section>
  );
}

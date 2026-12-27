"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import BookingModal from "@/components/BookingModal";

type BookableStudio = {
  id: string;
  name: string;
  type: string;
  pricePerHour: number;
  securityDeposit?: number;
  maxCapacity?: number;
  openHour: number;
  closeHour: number;
};

type SessionUserSummary = {
  id: string;
  name: string;
  email: string;
} | null;

type BookNowButtonProps = {
  studio?: BookableStudio | null;
  currentUser?: SessionUserSummary;
  targetId?: string;
  className?: string;
};

/**
 * Primary "Book Workspace Now" button on /studios/[id].
 * Opens BookingModal for logged-in users; redirects guests to /login?next=...
 */
export default function BookNowButton({
  studio = null,
  currentUser = null,
  targetId = "booking-panel",
  className = "",
}: BookNowButtonProps) {
  const router = useRouter();
  const [open, setOpen] = useState(false);

  function handleClick() {
    if (studio) {
      if (!currentUser) {
        toast.info("Please sign in to book this workspace.");
        router.push(
          `/login?next=${encodeURIComponent(`/studios/${studio.id}`)}`,
        );
        return;
      }
      setOpen(true);
      return;
    }

    const el = document.getElementById(targetId);
    if (!el) return;
    el.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  return (
    <>
      <button
        type="button"
        onClick={handleClick}
        className={`inline-flex h-11 items-center justify-center rounded-xl bg-gradient-to-r from-violet-500 to-fuchsia-500 px-6 text-sm font-semibold text-white shadow-lg shadow-violet-900/30 transition hover:from-violet-400 hover:to-fuchsia-400 ${className}`}
      >
        Book Workspace Now
      </button>

      {studio && (
        <BookingModal
          open={open}
          studio={studio}
          currentUser={currentUser}
          onClose={() => setOpen(false)}
          onBooked={() => {}}
        />
      )}
    </>
  );
}

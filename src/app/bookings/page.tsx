import type { Metadata } from "next";
import BookingsLookup from "@/components/BookingsLookup";

export const metadata: Metadata = {
  title: "My bookings — StudioSpace",
};

export default function BookingsPage() {
  return (
    <div className="mx-auto w-full max-w-3xl flex-1 px-4 py-10">
      <h1 className="text-3xl font-semibold tracking-tight text-white">My bookings</h1>
      <p className="mt-1 mb-6 text-zinc-400">
        Enter the email you used when booking to see all your reservations.
      </p>
      <BookingsLookup />
      <p className="mt-6 text-xs text-zinc-600">
        Tip: try <span className="font-mono">demo@studiospace.app</span> to see a sample booking.
      </p>
    </div>
  );
}

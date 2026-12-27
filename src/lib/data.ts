export type StudioReview = {
  id: string;
  userId: string;
  userName: string;
  rating: number;
  comment: string;
  createdAt: string | null;
};

export type Studio = {
  id: string;
  name: string;
  type: "Recording" | "Photo" | "Film" | "Podcast" | "Dance" | "Rehearsal";
  location: string;
  pricePerHour: number;
  securityDeposit?: number;
  maxCapacity?: number;
  imageUrl?: string;
  gallery?: string[];
  images?: string[];
  hostName?: string;
  hostEmail?: string;
  ownerId?: string;
  rating: number;
  reviews: number;
  reviewItems?: StudioReview[];
  amenities: string[];
  description: string;
  gradient: string;
  emoji: string;
  openHour: number;
  closeHour: number;
  createdAt?: string;
};

export type Booking = {
  id: string;
  studioId: string;
  date: string; // YYYY-MM-DD
  startTime: string; // HH:00 (24h)
  hours: number;
  name: string;
  email: string;
  createdAt: string;
};

export const studios: Studio[] = [
  {
    id: "echo-chamber",
    name: "Echo Chamber A",
    type: "Recording",
    location: "Downtown, Studio District",
    pricePerHour: 75,
    rating: 4.9,
    reviews: 128,
    amenities: ["Neumann U87", "SSL Console", "Live Room", "Engineer on call", "Wi-Fi"],
    description:
      "Professional recording studio with a spacious live room, isolated booths and a classic SSL console. Ideal for full bands, solo artists and voice-over work.",
    gradient: "from-violet-600 via-fuchsia-500 to-pink-500",
    emoji: "🎙️",
    openHour: 8,
    closeHour: 23,
  },
  {
    id: "pixel-loft",
    name: "Pixel Loft",
    type: "Photo",
    location: "Riverside, Warehouse 12",
    pricePerHour: 60,
    rating: 4.8,
    reviews: 96,
    amenities: ["Cyclorama wall", "Profoto strobes", "Daylight windows", "Makeup station", "Parking"],
    description:
      "Bright 180 m² photo loft with a white cyclorama, huge daylight windows and a full Profoto lighting kit. Great for fashion, product and portrait shoots.",
    gradient: "from-sky-500 via-cyan-400 to-teal-400",
    emoji: "📷",
    openHour: 7,
    closeHour: 21,
  },
  {
    id: "black-box",
    name: "Black Box Stage",
    type: "Film",
    location: "North Gate, Sound Stage 3",
    pricePerHour: 120,
    rating: 4.7,
    reviews: 54,
    amenities: ["Green screen", "Lighting grid", "Camera dolly", "Sound treatment", "Client lounge"],
    description:
      "Fully equipped sound stage with a green screen, overhead lighting grid and grip gear. Built for commercials, music videos and short films.",
    gradient: "from-zinc-700 via-zinc-600 to-zinc-500",
    emoji: "🎬",
    openHour: 6,
    closeHour: 24,
  },
  {
    id: "on-air-room",
    name: "On-Air Room",
    type: "Podcast",
    location: "Midtown, Level 4",
    pricePerHour: 35,
    rating: 4.9,
    reviews: 210,
    amenities: ["4x Shure SM7B", "Rodecaster Pro", "Acoustic panels", "Video capable", "Coffee bar"],
    description:
      "Cozy podcast room set up for up to four hosts with broadcast-ready audio and optional video. Walk in, hit record, walk out with great sound.",
    gradient: "from-amber-500 via-orange-500 to-red-500",
    emoji: "🎧",
    openHour: 8,
    closeHour: 22,
  },
  {
    id: "motion-lab",
    name: "Motion Lab",
    type: "Dance",
    location: "East Yard, Building B",
    pricePerHour: 45,
    rating: 4.6,
    reviews: 73,
    amenities: ["Sprung floor", "Wall mirrors", "Sound system", "Ballet barres", "Showers"],
    description:
      "Large dance studio with sprung floor, full-wall mirrors and a punchy sound system. Perfect for rehearsals, classes and choreography sessions.",
    gradient: "from-emerald-500 via-green-500 to-lime-400",
    emoji: "💃",
    openHour: 6,
    closeHour: 22,
  },
  {
    id: "amp-room",
    name: "Amp Room 2",
    type: "Rehearsal",
    location: "Old Town, Basement Level",
    pricePerHour: 30,
    rating: 4.5,
    reviews: 142,
    amenities: ["Backline included", "Drum kit", "PA system", "Lockers", "24/7 access"],
    description:
      "Loud, sweat-ready rehearsal room with full backline — drum kit, bass and guitar amps. Grab your band and plug in.",
    gradient: "from-rose-500 via-red-500 to-purple-600",
    emoji: "🎸",
    openHour: 0,
    closeHour: 24,
  },
];

// ---------------------------------------------------------------------------
// Bookings store — kept on globalThis so it survives HMR during development.
// ---------------------------------------------------------------------------

type Store = { bookings: Booking[] };

function getStore(): Store {
  const g = globalThis as typeof globalThis & { __studiospaceStore?: Store };
  if (!g.__studiospaceStore) {
    g.__studiospaceStore = { bookings: seedBookings() };
  }
  return g.__studiospaceStore;
}

function seedBookings(): Booking[] {
  const today = new Date();
  const iso = (d: Date) => d.toISOString().slice(0, 10);
  const tomorrow = new Date(today);
  tomorrow.setDate(today.getDate() + 1);
  return [
    {
      id: "bk_seed_1",
      studioId: "on-air-room",
      date: iso(tomorrow),
      startTime: "10:00",
      hours: 2,
      name: "Demo User",
      email: "demo@studiospace.app",
      createdAt: today.toISOString(),
    },
  ];
}

export function getStudios(): Studio[] {
  return studios;
}

export function getStudio(id: string): Studio | undefined {
  return studios.find((s) => s.id === id);
}

export function getBookings(): Booking[] {
  return getStore().bookings;
}

export function getBookingsByEmail(email: string): Booking[] {
  const normalized = email.trim().toLowerCase();
  return getBookings()
    .filter((b) => b.email.toLowerCase() === normalized)
    .sort((a, b) => (a.date + a.startTime).localeCompare(b.date + b.startTime));
}

export function getBookingsForStudio(studioId: string): Booking[] {
  return getBookings().filter((b) => b.studioId === studioId);
}

export type Slot = { time: string; available: boolean };

/** Hourly slots for a studio on a given date, minus already-booked hours. */
export function getAvailability(studioId: string, date: string): Slot[] | null {
  const studio = getStudio(studioId);
  if (!studio) return null;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return null;

  const booked = new Set<string>();
  for (const b of getBookingsForStudio(studioId)) {
    if (b.date !== date) continue;
    const start = parseInt(b.startTime.slice(0, 2), 10);
    for (let h = 0; h < b.hours; h++) booked.add(String(start + h).padStart(2, "0"));
  }

  const slots: Slot[] = [];
  const { openHour, closeHour } = studio;
  const lastStart = closeHour === 24 ? 23 : closeHour - 1;
  for (let h = openHour; h <= lastStart; h++) {
    const time = `${String(h).padStart(2, "0")}:00`;
    slots.push({ time, available: !booked.has(String(h).padStart(2, "0")) });
  }
  return slots;
}

export type BookingInput = {
  studioId: string;
  date: string;
  startTime: string;
  hours: number;
  name: string;
  email: string;
};

export type BookingResult =
  | { ok: true; booking: Booking }
  | { ok: false; error: string };

export function createBooking(input: BookingInput): BookingResult {
  const { studioId, date, startTime, hours, name, email } = input;

  const studio = getStudio(studioId);
  if (!studio) return { ok: false, error: "Studio not found." };
  if (!name.trim()) return { ok: false, error: "Please enter your name." };
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim()))
    return { ok: false, error: "Please enter a valid email address." };
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return { ok: false, error: "Invalid date." };
  if (!Number.isInteger(hours) || hours < 1 || hours > 12)
    return { ok: false, error: "Booking must be between 1 and 12 hours." };

  const startHour = parseInt(startTime.slice(0, 2), 10);
  if (!/^\d{2}:00$/.test(startTime) || Number.isNaN(startHour))
    return { ok: false, error: "Invalid start time." };

  const endHour = startHour + hours;
  if (startHour < studio.openHour || endHour > (studio.closeHour === 24 ? 24 : studio.closeHour))
    return { ok: false, error: `Studio is open ${studio.openHour}:00–${studio.closeHour}:00.` };

  // Reject if any requested hour is already taken.
  const slots = getAvailability(studioId, date);
  if (!slots) return { ok: false, error: "Invalid date." };
  for (let h = 0; h < hours; h++) {
    const time = `${String(startHour + h).padStart(2, "0")}:00`;
    const slot = slots.find((s) => s.time === time);
    if (!slot) return { ok: false, error: "Selected time is outside studio hours." };
    if (!slot.available) return { ok: false, error: `${time} is already booked. Pick another slot.` };
  }

  const booking: Booking = {
    id: `bk_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
    studioId,
    date,
    startTime,
    hours,
    name: name.trim(),
    email: email.trim().toLowerCase(),
    createdAt: new Date().toISOString(),
  };
  getStore().bookings.push(booking);
  return { ok: true, booking };
}

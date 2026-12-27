/**
 * Seed script — upserts the studio catalog (data/studios.js) into MongoDB.
 * Idempotent: re-running updates existing docs by `id` and inserts new ones,
 * never duplicating. Bookings and users are untouched.
 *
 * Run:  npm run seed
 */
import "dotenv/config";
import { connectDB, collections, closeDB } from "../config/db.js";
import { studios } from "../data/studios.js";

async function seed() {
  await connectDB();
  const { studios: col } = collections();

  let inserted = 0;
  let updated = 0;

  for (const studio of studios) {
    const { id, ...fields } = studio;
    const now = new Date();
    const result = await col.updateOne(
      { id },
      {
        $set: { ...fields, updatedAt: now },
        $setOnInsert: { id, createdAt: now },
      },
      { upsert: true },
    );
    if (result.upsertedCount) inserted++;
    else if (result.modifiedCount) updated++;
  }

  const total = await col.countDocuments();
  console.log(
    `Seed complete — inserted: ${inserted}, updated: ${updated}, total studios: ${total}`,
  );
  await closeDB();
}

seed().catch(async (err) => {
  console.error("Seed failed:", err.message);
  await closeDB().catch(() => {});
  process.exit(1);
});

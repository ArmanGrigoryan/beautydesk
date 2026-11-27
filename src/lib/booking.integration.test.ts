import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { db } from "@/lib/db";
import { BookingError, cancelBookingByToken, createBooking, getAvailability } from "@/lib/booking";

// Runs against the demo database (seeded). Uses a future Wednesday so "now" never interferes.
function nextWednesday() {
  const d = new Date();
  d.setUTCDate(d.getUTCDate() + 14);
  while (d.getUTCDay() !== 3) d.setUTCDate(d.getUTCDate() + 1);
  return d.toISOString().slice(0, 10);
}
const date = nextWednesday();
const email = "integration-test@example.com";
let colourId = "";
let manicureId = "";
let facialId = "";
let sofieId = "";
let lenaId = "";
let noorId = "";

beforeAll(async () => {
  colourId = (await db.treatment.findUniqueOrThrow({ where: { slug: "colour-balayage" } })).id; // hair, 150 min
  manicureId = (await db.treatment.findUniqueOrThrow({ where: { slug: "manicure" } })).id; // nails
  facialId = (await db.treatment.findUniqueOrThrow({ where: { slug: "classic-facial" } })).id; // skin
  sofieId = (await db.stylist.findUniqueOrThrow({ where: { slug: "sofie" } })).id; // hair, brows
  lenaId = (await db.stylist.findUniqueOrThrow({ where: { slug: "lena" } })).id; // nails, brows
  noorId = (await db.stylist.findUniqueOrThrow({ where: { slug: "noor" } })).id; // skin
  await db.booking.deleteMany({ where: { customer: { email } } });
});
afterAll(async () => {
  await db.booking.deleteMany({ where: { customer: { email } } });
  await db.customer.deleteMany({ where: { email } });
  await db.$disconnect();
});

const req = (startMin: number, over: Partial<{ treatmentId: string; stylistId: string }> = {}) => ({
  treatmentId: colourId, stylistId: sofieId, date, startMin, name: "Test Customer", email, locale: "en" as const, ...over,
});

describe("skills: stylists without the required skill are not offered", () => {
  it("offers only the nail-qualified stylist for a manicure", async () => {
    const all = await getAvailability(manicureId, date, "any");
    expect(all.map((a) => a.stylistId)).toEqual([lenaId]);
  });
  it("offers only the skin-qualified stylist for a facial", async () => {
    const all = await getAvailability(facialId, date, "any");
    expect(all.map((a) => a.stylistId)).toEqual([noorId]);
  });
  it("rejects a booking with an unqualified stylist on the server", async () => {
    await expect(createBooking(req(10 * 60, { treatmentId: manicureId, stylistId: sofieId }))).rejects.toMatchObject({ code: "SLOT_TAKEN" });
    expect(await db.booking.count({ where: { customer: { email } } })).toBe(0);
  });
});

describe("book a 150-minute colour treatment with a qualified stylist", () => {
  let token = "";
  it("offers 13:30 before booking", async () => {
    const [sofie] = await getAvailability(colourId, date, sofieId);
    expect(sofie.slots).toContain(13 * 60 + 30);
  });
  it("books 13:30 and persists it (ends 16:00)", async () => {
    const b = await createBooking(req(13 * 60 + 30));
    token = b.token;
    expect(b.endsAt.getTime() - b.startsAt.getTime()).toBe(150 * 60_000);
    expect(await db.booking.count({ where: { id: b.id } })).toBe(1);
  });
  it("blocks the chosen time and overlapping ones", async () => {
    const [sofie] = await getAvailability(colourId, date, sofieId);
    for (const t of [13 * 60 + 30, 14 * 60, 15 * 60]) expect(sofie.slots).not.toContain(t);
  });
  it("rejects an overlapping booking", async () => {
    await expect(createBooking(req(15 * 60))).rejects.toMatchObject({ code: "SLOT_TAKEN" });
  });
  it("lets only one of two simultaneous bookings win", async () => {
    const results = await Promise.allSettled([createBooking(req(9 * 60)), createBooking(req(9 * 60 + 15))]);
    expect(results.filter((r) => r.status === "fulfilled")).toHaveLength(1);
    const failed = results.find((r) => r.status === "rejected") as PromiseRejectedResult;
    expect(failed.reason).toBeInstanceOf(BookingError);
  });
  it("reopens the time after cancellation", async () => {
    await cancelBookingByToken(token);
    const [sofie] = await getAvailability(colourId, date, sofieId);
    expect(sofie.slots).toContain(13 * 60 + 30);
  });
  it("rejects invalid input", async () => {
    await expect(createBooking({ ...req(14 * 60), email: "nope" })).rejects.toMatchObject({ code: "INVALID" });
  });
});

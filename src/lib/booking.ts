import { randomBytes } from "node:crypto";
import { z } from "zod";
import { db } from "@/lib/db";
import { freeSlots, type Interval } from "@/lib/availability";

export const bookingInput = z.object({
  treatmentId: z.string().min(1),
  stylistId: z.string().min(1), // a concrete stylist id, or "any"
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  startMin: z.number().int().min(0).max(24 * 60),
  name: z.string().trim().min(2).max(80),
  email: z.string().trim().email().max(120),
  phone: z.string().trim().max(30).optional(),
  locale: z.enum(["en", "nl", "fr"]).default("en"),
});
export type BookingInput = z.infer<typeof bookingInput>;

export class BookingError extends Error {
  constructor(public code: "SLOT_TAKEN" | "NOT_FOUND" | "INVALID" | "PAST") {
    super(code);
  }
}

const dayStart = (date: string) => new Date(`${date}T00:00:00.000Z`);
const at = (date: string, min: number) => new Date(dayStart(date).getTime() + min * 60_000);
const minutesOf = (d: Date, date: string) => Math.round((d.getTime() - dayStart(date).getTime()) / 60_000);

/** Free start times for a treatment/day, per stylist. */
export async function getAvailability(treatmentId: string, date: string, stylistId?: string) {
  const treatment = await db.treatment.findUnique({ where: { id: treatmentId } });
  if (!treatment || !treatment.active) throw new BookingError("NOT_FOUND");
  const weekday = dayStart(date).getUTCDay();
  const stylists = await db.stylist.findMany({
    where: { active: true, skills: { has: treatment.requiredSkill }, ...(stylistId && stylistId !== "any" ? { id: stylistId } : {}) },
    include: {
      hours: { where: { weekday } },
      timeOff: { where: { startsAt: { lt: at(date, 24 * 60) }, endsAt: { gt: at(date, 0) } } },
      bookings: {
        where: { status: { in: ["CONFIRMED", "COMPLETED"] }, startsAt: { lt: at(date, 24 * 60) }, endsAt: { gt: at(date, 0) } },
      },
    },
  });
  const now = new Date();
  const todayStr = now.toISOString().slice(0, 10);
  const nowMin = date === todayStr ? now.getUTCHours() * 60 + now.getUTCMinutes() : date < todayStr ? 24 * 60 : undefined;
  return stylists.map((b) => {
    const busy: Interval[] = [
      ...b.bookings.map((x) => ({ start: minutesOf(x.startsAt, date), end: minutesOf(x.endsAt, date) })),
      ...b.timeOff.map((x) => ({
        start: Math.max(0, minutesOf(x.startsAt, date)),
        end: Math.min(24 * 60, minutesOf(x.endsAt, date)),
      })),
    ];
    return { stylistId: b.id, name: b.name, slots: freeSlots(b.hours[0] ?? null, treatment.durationMin, busy, { nowMin }) };
  });
}

/** Creates a booking. Re-validates availability server-side; the DB exclusion constraint is the final guard. */
export async function createBooking(raw: unknown) {
  const parsed = bookingInput.safeParse(raw);
  if (!parsed.success) throw new BookingError("INVALID");
  const input = parsed.data;
  const treatment = await db.treatment.findUnique({ where: { id: input.treatmentId } });
  if (!treatment || !treatment.active) throw new BookingError("NOT_FOUND");

  const availability = await getAvailability(input.treatmentId, input.date, input.stylistId);
  const chosen = availability.find((a) => a.slots.includes(input.startMin));
  if (!chosen) throw new BookingError(input.date < new Date().toISOString().slice(0, 10) ? "PAST" : "SLOT_TAKEN");

  const startsAt = at(input.date, input.startMin);
  const endsAt = at(input.date, input.startMin + treatment.durationMin);
  const token = randomBytes(18).toString("base64url");
  try {
    return await db.$transaction(async (tx) => {
      const customer = await tx.customer.upsert({
        where: { email: input.email.toLowerCase() },
        update: { name: input.name, phone: input.phone },
        create: { name: input.name, email: input.email.toLowerCase(), phone: input.phone },
      });
      const booking = await tx.booking.create({
        data: {
          token, treatmentId: treatment.id, stylistId: chosen.stylistId, customerId: customer.id,
          startsAt, endsAt, priceCents: treatment.priceCents, locale: input.locale,
        },
      });
      await tx.activityLog.create({
        data: { actor: "customer", action: "booking.created", entity: "Booking", entityId: booking.id, detail: `${treatment.slug} ${input.date} ${input.startMin}` },
      });
      return booking;
    });
  } catch (e) {
    // 23P01 = exclusion_violation (overlap lost a race)
    if (JSON.stringify(e).includes("23P01") || String(e).includes("booking_no_overlap")) throw new BookingError("SLOT_TAKEN");
    throw e;
  }
}

export async function cancelBookingByToken(token: string) {
  const booking = await db.booking.findUnique({ where: { token } });
  if (!booking) throw new BookingError("NOT_FOUND");
  if (booking.status === "CANCELLED") return booking;
  return db.$transaction(async (tx) => {
    const updated = await tx.booking.update({ where: { id: booking.id }, data: { status: "CANCELLED", cancelledAt: new Date() } });
    await tx.activityLog.create({ data: { actor: "customer", action: "booking.cancelled", entity: "Booking", entityId: booking.id } });
    return updated;
  });
}

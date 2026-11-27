"use server";

import { BookingError, cancelBookingByToken, createBooking, getAvailability } from "@/lib/booking";

export async function loadSlots(treatmentId: string, date: string, stylistId: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return [];
  try {
    return await getAvailability(treatmentId, date, stylistId);
  } catch {
    return [];
  }
}

export type SubmitResult = { ok: true; token: string } | { ok: false; error: "name" | "email" | "slot" | "past" | "generic" };

export async function submitBooking(input: {
  treatmentId: string;
  stylistId: string;
  date: string;
  startMin: number;
  name: string;
  email: string;
  phone?: string;
  locale: "en" | "nl" | "fr";
}): Promise<SubmitResult> {
  try {
    const b = await createBooking(input);
    return { ok: true, token: b.token };
  } catch (e) {
    if (e instanceof BookingError) {
      if (e.code === "SLOT_TAKEN") return { ok: false, error: "slot" };
      if (e.code === "PAST") return { ok: false, error: "past" };
      if (e.code === "INVALID") {
        if (!input.name || input.name.trim().length < 2) return { ok: false, error: "name" };
        return { ok: false, error: "email" };
      }
    }
    console.error("submitBooking failed", e);
    return { ok: false, error: "generic" };
  }
}

export async function cancelBooking(token: string) {
  try {
    await cancelBookingByToken(token);
    return { ok: true as const };
  } catch {
    return { ok: false as const };
  }
}

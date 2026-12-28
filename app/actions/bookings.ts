"use server";

import * as attachments from "@/lib/attachments";
import { getActor } from "@/lib/auth";
import * as bookings from "@/lib/bookings";
import { runAction } from "@/lib/respond";
import { idSchema, type BookingInput } from "@/lib/schemas";

export async function createBooking(payload: BookingInput) {
  return runAction(async () => bookings.createBooking(await getActor(), payload));
}

export async function updateBooking(id: number, payload: BookingInput) {
  return runAction(async () =>
    bookings.updateBooking(await getActor(), idSchema.parse(id), payload),
  );
}

export async function cancelBooking(id: number) {
  return runAction(async () => bookings.cancelBooking(await getActor(), idSchema.parse(id)));
}

export async function approveBooking(id: number) {
  return runAction(async () => bookings.approveBooking(await getActor(), idSchema.parse(id)));
}

export async function requestRevision(id: number, adminNote: string) {
  return runAction(async () =>
    bookings.requestRevision(await getActor(), idSchema.parse(id), adminNote),
  );
}

export async function rejectBooking(id: number, adminNote: string) {
  return runAction(async () =>
    bookings.rejectBooking(await getActor(), idSchema.parse(id), adminNote),
  );
}

export async function deleteAttachment(id: number) {
  return runAction(async () => attachments.deleteAttachment(await getActor(), idSchema.parse(id)));
}

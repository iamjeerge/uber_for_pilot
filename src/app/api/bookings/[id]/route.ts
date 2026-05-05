import { NextRequest } from "next/server";
import { z } from "zod";
import type { Prisma } from "@/generated/prisma/client";
import { prisma } from "@/lib/prisma";
import { ok, err } from "@/lib/response";
import { requireAuth } from "@/lib/require-auth";

const patchSchema = z.object({
  action: z.enum(["accept", "decline", "cancel"]),
});

type RouteContext = { params: Promise<{ id: string }> };

export async function GET(_req: NextRequest, { params }: RouteContext) {
  const { session, response } = await requireAuth();
  if (response) return response;

  const { id } = await params;
  const booking = await prisma.booking.findUnique({
    where: { id },
    include: {
      flight: {
        include: { pilot: { select: { id: true, name: true } }, aircraft: true },
      },
      passenger: { select: { id: true, name: true, email: true } },
      reviews: true,
      messages: { orderBy: { sentAt: "asc" } },
    },
  });

  if (!booking) return err("Booking not found", 404);

  const user = session!.user;
  const canView =
    booking.passengerId === user.id || booking.flight.pilotId === user.id || user.role === "ADMIN";
  if (!canView) return err("Forbidden", 403);

  return ok(booking);
}

export async function PATCH(req: NextRequest, { params }: RouteContext) {
  const { session, response } = await requireAuth();
  if (response) return response;

  const { id } = await params;
  const body = await req.json().catch(() => null);
  if (!body) return err("Invalid JSON", 400);

  const parsed = patchSchema.safeParse(body);
  if (!parsed.success) return err(parsed.error.issues[0].message, 400);

  const booking = await prisma.booking.findUnique({
    where: { id },
    include: { flight: true },
  });
  if (!booking) return err("Booking not found", 404);

  const user = session!.user;
  const isPilot = booking.flight.pilotId === user.id;
  const isPassenger = booking.passengerId === user.id;

  const { action } = parsed.data;

  if (action === "accept") {
    if (!isPilot && user.role !== "ADMIN") return err("Only the pilot can accept bookings", 403);
    if (booking.status !== "PENDING") return err("Booking is not pending", 400);

    const updated = await prisma.booking.update({
      where: { id },
      data: { status: "CONFIRMED" },
    });
    return ok(updated);
  }

  if (action === "decline") {
    if (!isPilot && user.role !== "ADMIN") return err("Only the pilot can decline bookings", 403);
    if (booking.status !== "PENDING") return err("Booking is not pending", 400);

    const updated = await prisma.$transaction(async (tx: Prisma.TransactionClient) => {
      await tx.flight.update({
        where: { id: booking.flightId },
        data: { availableSeats: { increment: booking.seatCount } },
      });
      return tx.booking.update({ where: { id }, data: { status: "CANCELLED" } });
    });
    return ok(updated);
  }

  if (action === "cancel") {
    if (!isPassenger && user.role !== "ADMIN")
      return err("Only the passenger can cancel bookings", 403);
    if (!["PENDING", "CONFIRMED"].includes(booking.status))
      return err("Booking cannot be cancelled", 400);

    const updated = await prisma.$transaction(async (tx: Prisma.TransactionClient) => {
      await tx.flight.update({
        where: { id: booking.flightId },
        data: { availableSeats: { increment: booking.seatCount } },
      });
      return tx.booking.update({ where: { id }, data: { status: "CANCELLED" } });
    });
    return ok(updated);
  }

  return err("Invalid action", 400);
}

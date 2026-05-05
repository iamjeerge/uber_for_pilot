import { NextRequest } from "next/server";
import { z } from "zod";
import type { Prisma } from "@/generated/prisma/client";
import { prisma } from "@/lib/prisma";
import { ok, err } from "@/lib/response";
import { requireAuth } from "@/lib/require-auth";

const createSchema = z.object({
  flightId: z.string().cuid(),
  seatCount: z.number().int().min(1),
});

export async function GET() {
  const { session, response } = await requireAuth();
  if (response) return response;

  const user = session!.user;

  const bookings = await prisma.booking.findMany({
    where: user.role === "PILOT" ? { flight: { pilotId: user.id } } : { passengerId: user.id },
    include: {
      flight: {
        select: {
          departureAirport: true,
          arrivalAirport: true,
          departureTime: true,
          arrivalTime: true,
          status: true,
        },
      },
      passenger: { select: { id: true, name: true, email: true } },
    },
    orderBy: { createdAt: "desc" },
  });

  return ok(bookings);
}

export async function POST(req: NextRequest) {
  const { session, response } = await requireAuth(["PASSENGER", "ADMIN"]);
  if (response) return response;

  const body = await req.json().catch(() => null);
  if (!body) return err("Invalid JSON", 400);

  const parsed = createSchema.safeParse(body);
  if (!parsed.success) return err(parsed.error.issues[0].message, 400);

  const { flightId, seatCount } = parsed.data;

  const flight = await prisma.flight.findUnique({ where: { id: flightId } });
  if (!flight) return err("Flight not found", 404);
  if (flight.status !== "OPEN") return err("Flight is not open for booking", 400);
  if (flight.availableSeats < seatCount) return err("Not enough available seats", 400);

  const totalAmount = Number(flight.pricePerSeat) * seatCount;

  const booking = await prisma.$transaction(async (tx: Prisma.TransactionClient) => {
    await tx.flight.update({
      where: { id: flightId },
      data: { availableSeats: { decrement: seatCount } },
    });

    return tx.booking.create({
      data: {
        flightId,
        passengerId: session!.user.id,
        seatCount,
        totalAmount,
        status: "PENDING",
      },
      include: { flight: true },
    });
  });

  return ok(booking, undefined, 201);
}

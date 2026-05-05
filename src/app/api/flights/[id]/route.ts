import { NextRequest } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { ok, err } from "@/lib/response";
import { requireAuth } from "@/lib/require-auth";

const updateSchema = z
  .object({
    departureAirport: z.string().min(3).max(4).optional(),
    arrivalAirport: z.string().min(3).max(4).optional(),
    departureTime: z.string().datetime().optional(),
    arrivalTime: z.string().datetime().optional(),
    availableSeats: z.number().int().min(1).optional(),
    pricePerSeat: z.number().positive().optional(),
    status: z.enum(["OPEN", "CANCELLED"]).optional(),
  })
  .partial();

type RouteContext = { params: Promise<{ id: string }> };

export async function GET(_req: NextRequest, { params }: RouteContext) {
  const { id } = await params;

  const flight = await prisma.flight.findUnique({
    where: { id },
    include: {
      pilot: { select: { id: true, name: true, avatar: true } },
      aircraft: true,
      bookings: {
        select: { id: true, seatCount: true, status: true },
      },
    },
  });
  if (!flight) return err("Flight not found", 404);

  return ok(flight);
}

export async function PATCH(req: NextRequest, { params }: RouteContext) {
  const { session, response } = await requireAuth(["PILOT", "ADMIN"]);
  if (response) return response;

  const { id } = await params;
  const body = await req.json().catch(() => null);
  if (!body) return err("Invalid JSON", 400);

  const parsed = updateSchema.safeParse(body);
  if (!parsed.success) return err(parsed.error.issues[0].message, 400);

  const flight = await prisma.flight.findUnique({ where: { id } });
  if (!flight) return err("Flight not found", 404);
  if (flight.pilotId !== session!.user.id && session!.user.role !== "ADMIN") {
    return err("Forbidden", 403);
  }

  const data: Record<string, unknown> = { ...parsed.data };
  if (parsed.data.departureTime) data.departureTime = new Date(parsed.data.departureTime);
  if (parsed.data.arrivalTime) data.arrivalTime = new Date(parsed.data.arrivalTime);

  const updated = await prisma.flight.update({ where: { id }, data });
  return ok(updated);
}

export async function DELETE(_req: NextRequest, { params }: RouteContext) {
  const { session, response } = await requireAuth(["PILOT", "ADMIN"]);
  if (response) return response;

  const { id } = await params;
  const flight = await prisma.flight.findUnique({ where: { id } });
  if (!flight) return err("Flight not found", 404);
  if (flight.pilotId !== session!.user.id && session!.user.role !== "ADMIN") {
    return err("Forbidden", 403);
  }

  await prisma.flight.update({ where: { id }, data: { status: "CANCELLED" } });
  return ok({ id, status: "CANCELLED" });
}

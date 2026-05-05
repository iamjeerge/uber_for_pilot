import { NextRequest } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { ok, err } from "@/lib/response";
import { requireAuth } from "@/lib/require-auth";

const createSchema = z.object({
  aircraftId: z.string().cuid(),
  departureAirport: z.string().min(3).max(4),
  arrivalAirport: z.string().min(3).max(4),
  departureTime: z.string().datetime(),
  arrivalTime: z.string().datetime(),
  availableSeats: z.number().int().min(1),
  pricePerSeat: z.number().positive(),
});

export async function GET(req: NextRequest) {
  const { searchParams } = req.nextUrl;
  const departure = searchParams.get("departure");
  const arrival = searchParams.get("arrival");
  const date = searchParams.get("date");
  const status = searchParams.get("status");
  const page = Math.max(1, Number(searchParams.get("page") ?? 1));
  const limit = Math.min(50, Math.max(1, Number(searchParams.get("limit") ?? 20)));

  const where = {
    ...(departure ? { departureAirport: departure.toUpperCase() } : {}),
    ...(arrival ? { arrivalAirport: arrival.toUpperCase() } : {}),
    ...(date
      ? {
          departureTime: { gte: new Date(date), lt: new Date(new Date(date).getTime() + 86400000) },
        }
      : {}),
    ...(status
      ? { status: status as "OPEN" | "BOOKED" | "COMPLETED" | "CANCELLED" }
      : { status: "OPEN" as const }),
  };

  const [total, flights] = await Promise.all([
    prisma.flight.count({ where }),
    prisma.flight.findMany({
      where,
      include: {
        pilot: { select: { id: true, name: true, avatar: true } },
        aircraft: { select: { type: true, model: true, capacity: true } },
      },
      orderBy: { departureTime: "asc" },
      skip: (page - 1) * limit,
      take: limit,
    }),
  ]);

  return ok(flights, { total, page, limit, pages: Math.ceil(total / limit) });
}

export async function POST(req: NextRequest) {
  const { session, response } = await requireAuth(["PILOT", "ADMIN"]);
  if (response) return response;

  const body = await req.json().catch(() => null);
  if (!body) return err("Invalid JSON", 400);

  const parsed = createSchema.safeParse(body);
  if (!parsed.success) return err(parsed.error.issues[0].message, 400);

  const aircraft = await prisma.aircraft.findFirst({
    where: { id: parsed.data.aircraftId, pilot: { userId: session!.user.id } },
  });
  if (!aircraft) return err("Aircraft not found or not owned by you", 404);

  const dep = new Date(parsed.data.departureTime);
  const arr = new Date(parsed.data.arrivalTime);
  if (arr <= dep) return err("Arrival must be after departure", 400);

  const flight = await prisma.flight.create({
    data: {
      pilotId: session!.user.id,
      aircraftId: parsed.data.aircraftId,
      departureAirport: parsed.data.departureAirport.toUpperCase(),
      arrivalAirport: parsed.data.arrivalAirport.toUpperCase(),
      departureTime: dep,
      arrivalTime: arr,
      availableSeats: parsed.data.availableSeats,
      pricePerSeat: parsed.data.pricePerSeat,
    },
    include: { aircraft: true },
  });

  return ok(flight, undefined, 201);
}

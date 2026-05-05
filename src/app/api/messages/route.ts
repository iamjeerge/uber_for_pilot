import { NextRequest } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { ok, err } from "@/lib/response";
import { requireAuth } from "@/lib/require-auth";

const createSchema = z.object({
  bookingId: z.string().cuid(),
  body: z.string().min(1).max(2000),
});

export async function GET(req: NextRequest) {
  const { session, response } = await requireAuth();
  if (response) return response;

  const { searchParams } = req.nextUrl;
  const bookingId = searchParams.get("bookingId");
  if (!bookingId) return err("bookingId is required", 400);

  const booking = await prisma.booking.findUnique({
    where: { id: bookingId },
    include: { flight: true },
  });
  if (!booking) return err("Booking not found", 404);

  const user = session!.user;
  const canAccess =
    booking.passengerId === user.id || booking.flight.pilotId === user.id || user.role === "ADMIN";
  if (!canAccess) return err("Forbidden", 403);

  const messages = await prisma.message.findMany({
    where: { bookingId },
    include: { sender: { select: { id: true, name: true, avatar: true } } },
    orderBy: { sentAt: "asc" },
  });

  return ok(messages);
}

export async function POST(req: NextRequest) {
  const { session, response } = await requireAuth();
  if (response) return response;

  const body = await req.json().catch(() => null);
  if (!body) return err("Invalid JSON", 400);

  const parsed = createSchema.safeParse(body);
  if (!parsed.success) return err(parsed.error.issues[0].message, 400);

  const { bookingId, body: messageBody } = parsed.data;

  const booking = await prisma.booking.findUnique({
    where: { id: bookingId },
    include: { flight: true },
  });
  if (!booking) return err("Booking not found", 404);

  const user = session!.user;
  const canMessage =
    booking.passengerId === user.id || booking.flight.pilotId === user.id || user.role === "ADMIN";
  if (!canMessage) return err("Forbidden", 403);

  const message = await prisma.message.create({
    data: { bookingId, senderId: user.id, body: messageBody },
    include: { sender: { select: { id: true, name: true, avatar: true } } },
  });

  return ok(message, undefined, 201);
}

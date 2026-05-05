import { NextRequest } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { ok, err } from "@/lib/response";
import { requireAuth } from "@/lib/require-auth";

const createSchema = z.object({
  bookingId: z.string().cuid(),
  targetId: z.string().cuid(),
  targetType: z.enum(["PILOT", "PASSENGER"]),
  rating: z.number().int().min(1).max(5),
  comment: z.string().max(1000).optional(),
});

export async function GET(req: NextRequest) {
  const { searchParams } = req.nextUrl;
  const targetId = searchParams.get("targetId");
  const targetType = searchParams.get("targetType");
  const page = Math.max(1, Number(searchParams.get("page") ?? 1));
  const limit = Math.min(50, Math.max(1, Number(searchParams.get("limit") ?? 20)));

  const where = {
    ...(targetId ? { targetId } : {}),
    ...(targetType ? { targetType: targetType as "PILOT" | "PASSENGER" } : {}),
  };

  const [total, reviews] = await Promise.all([
    prisma.review.count({ where }),
    prisma.review.findMany({
      where,
      include: {
        author: { select: { id: true, name: true, avatar: true } },
        target: { select: { id: true, name: true } },
      },
      orderBy: { createdAt: "desc" },
      skip: (page - 1) * limit,
      take: limit,
    }),
  ]);

  return ok(reviews, { total, page, limit });
}

export async function POST(req: NextRequest) {
  const { session, response } = await requireAuth();
  if (response) return response;

  const body = await req.json().catch(() => null);
  if (!body) return err("Invalid JSON", 400);

  const parsed = createSchema.safeParse(body);
  if (!parsed.success) return err(parsed.error.issues[0].message, 400);

  const { bookingId, targetId, targetType, rating, comment } = parsed.data;

  const booking = await prisma.booking.findUnique({
    where: { id: bookingId },
    include: { flight: true },
  });
  if (!booking) return err("Booking not found", 404);
  if (booking.status !== "COMPLETED") return err("Can only review completed bookings", 400);

  const user = session!.user;
  const canReview = booking.passengerId === user.id || booking.flight.pilotId === user.id;
  if (!canReview) return err("Forbidden", 403);

  const existing = await prisma.review.findFirst({
    where: { bookingId, authorId: user.id },
  });
  if (existing) return err("You have already reviewed this booking", 409);

  const review = await prisma.review.create({
    data: { bookingId, authorId: user.id, targetId, targetType, rating, comment },
    include: { author: { select: { id: true, name: true } } },
  });

  return ok(review, undefined, 201);
}

import { NextRequest } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { ok, err } from "@/lib/response";
import { requireAuth } from "@/lib/require-auth";

const updateSchema = z
  .object({
    name: z.string().min(1).optional(),
    avatar: z.string().url().optional(),
  })
  .partial();

export async function GET() {
  const { session, response } = await requireAuth();
  if (response) return response;

  const user = await prisma.user.findUnique({
    where: { id: session!.user.id },
    select: { id: true, email: true, name: true, role: true, avatar: true, createdAt: true },
  });
  if (!user) return err("User not found", 404);

  return ok(user);
}

export async function POST(req: NextRequest) {
  const { session, response } = await requireAuth();
  if (response) return response;

  const body = await req.json().catch(() => null);
  if (!body) return err("Invalid JSON", 400);

  const parsed = updateSchema.safeParse(body);
  if (!parsed.success) return err(parsed.error.issues[0].message, 400);

  const user = await prisma.user.update({
    where: { id: session!.user.id },
    data: parsed.data,
    select: { id: true, email: true, name: true, role: true, avatar: true, updatedAt: true },
  });

  return ok(user);
}

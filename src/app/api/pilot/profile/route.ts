import { NextRequest } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { ok, err } from "@/lib/response";
import { requireAuth } from "@/lib/require-auth";

const profileSchema = z.object({
  licenseNumber: z.string().min(1),
  certificationType: z.enum(["IFR", "VFR", "BOTH"]),
  yearsExperience: z.number().int().min(0),
  bio: z.string().optional(),
});

const aircraftSchema = z.object({
  type: z.string().min(1),
  model: z.string().min(1),
  tailNumber: z.string().min(1),
  capacity: z.number().int().min(1),
  airworthinessExpiry: z.string().datetime(),
});

const upsertSchema = z.object({
  profile: profileSchema.partial(),
  aircraft: z.array(aircraftSchema).optional(),
});

export async function GET() {
  const { session, response } = await requireAuth(["PILOT", "ADMIN"]);
  if (response) return response;

  const profile = await prisma.pilotProfile.findUnique({
    where: { userId: session!.user.id },
    include: { aircraft: true },
  });
  if (!profile) return err("Pilot profile not found", 404);

  return ok(profile);
}

export async function POST(req: NextRequest) {
  const { session, response } = await requireAuth(["PILOT", "ADMIN"]);
  if (response) return response;

  const body = await req.json().catch(() => null);
  if (!body) return err("Invalid JSON", 400);

  const parsed = upsertSchema.safeParse(body);
  if (!parsed.success) return err(parsed.error.issues[0].message, 400);

  const { profile: profileData, aircraft: aircraftData } = parsed.data;

  const profile = await prisma.pilotProfile.upsert({
    where: { userId: session!.user.id },
    create: {
      userId: session!.user.id,
      licenseNumber: profileData.licenseNumber ?? "",
      certificationType: profileData.certificationType ?? "VFR",
      yearsExperience: profileData.yearsExperience ?? 0,
      bio: profileData.bio,
    },
    update: {
      ...profileData,
    },
  });

  if (aircraftData?.length) {
    await Promise.all(
      aircraftData.map((ac) =>
        prisma.aircraft.upsert({
          where: { tailNumber: ac.tailNumber },
          create: {
            ...ac,
            pilotId: profile.id,
            airworthinessExpiry: new Date(ac.airworthinessExpiry),
          },
          update: { ...ac, airworthinessExpiry: new Date(ac.airworthinessExpiry) },
        })
      )
    );
  }

  const result = await prisma.pilotProfile.findUnique({
    where: { id: profile.id },
    include: { aircraft: true },
  });

  return ok(result);
}

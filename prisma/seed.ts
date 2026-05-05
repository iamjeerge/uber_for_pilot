import "dotenv/config";
import { PrismaClient } from "../src/generated/prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
import bcrypt from "bcryptjs";

const adapter = new PrismaPg({ connectionString: process.env.DATABASE_URL! });
const prisma = new PrismaClient({ adapter });

async function main() {
  console.log("Seeding database...");

  const hash = (p: string) => bcrypt.hash(p, 12);

  // Pilots
  const pilotAce = await prisma.user.upsert({
    where: { email: "ace.maverick@example.com" },
    update: {},
    create: {
      email: "ace.maverick@example.com",
      name: "Ace Maverick",
      password: await hash("Pilot1234!"),
      role: "PILOT",
    },
  });

  const pilotSky = await prisma.user.upsert({
    where: { email: "sky.walker@example.com" },
    update: {},
    create: {
      email: "sky.walker@example.com",
      name: "Sky Walker",
      password: await hash("Pilot1234!"),
      role: "PILOT",
    },
  });

  // Passengers
  const passengerAlice = await prisma.user.upsert({
    where: { email: "alice.jones@example.com" },
    update: {},
    create: {
      email: "alice.jones@example.com",
      name: "Alice Jones",
      password: await hash("Pass1234!"),
      role: "PASSENGER",
    },
  });

  const passengerBob = await prisma.user.upsert({
    where: { email: "bob.smith@example.com" },
    update: {},
    create: {
      email: "bob.smith@example.com",
      name: "Bob Smith",
      password: await hash("Pass1234!"),
      role: "PASSENGER",
    },
  });

  // Admin
  await prisma.user.upsert({
    where: { email: "admin@uberpilot.com" },
    update: {},
    create: {
      email: "admin@uberpilot.com",
      name: "Platform Admin",
      password: await hash("Admin1234!"),
      role: "ADMIN",
    },
  });

  // Pilot profiles
  const aceProfile = await prisma.pilotProfile.upsert({
    where: { userId: pilotAce.id },
    update: {},
    create: {
      userId: pilotAce.id,
      licenseNumber: "ATP-2024-001",
      certificationType: "IFR",
      yearsExperience: 12,
      bio: "Commercial airline pilot with 12 years experience flying across the US and Europe.",
      isVerified: true,
    },
  });

  const skyProfile = await prisma.pilotProfile.upsert({
    where: { userId: pilotSky.id },
    update: {},
    create: {
      userId: pilotSky.id,
      licenseNumber: "PPL-2024-042",
      certificationType: "VFR",
      yearsExperience: 5,
      bio: "Private pilot specializing in scenic flights and short-hop charters.",
      isVerified: true,
    },
  });

  // Aircraft
  const cessna = await prisma.aircraft.upsert({
    where: { tailNumber: "N12345" },
    update: {},
    create: {
      pilotId: aceProfile.id,
      type: "Fixed Wing",
      model: "Cessna Citation XLS",
      tailNumber: "N12345",
      capacity: 8,
      airworthinessExpiry: new Date("2026-06-30"),
    },
  });

  const piper = await prisma.aircraft.upsert({
    where: { tailNumber: "N67890" },
    update: {},
    create: {
      pilotId: skyProfile.id,
      type: "Fixed Wing",
      model: "Piper PA-28",
      tailNumber: "N67890",
      capacity: 3,
      airworthinessExpiry: new Date("2026-12-31"),
    },
  });

  // Flights
  const flightSFOLAX = await prisma.flight.upsert({
    where: { id: "seed-flight-sfo-lax" },
    update: {},
    create: {
      id: "seed-flight-sfo-lax",
      pilotId: pilotAce.id,
      aircraftId: cessna.id,
      departureAirport: "KSFO",
      arrivalAirport: "KLAX",
      departureTime: new Date("2026-06-15T09:00:00Z"),
      arrivalTime: new Date("2026-06-15T10:30:00Z"),
      availableSeats: 6,
      pricePerSeat: 250,
      status: "OPEN",
    },
  });

  const flightOAKSAN = await prisma.flight.upsert({
    where: { id: "seed-flight-oak-san" },
    update: {},
    create: {
      id: "seed-flight-oak-san",
      pilotId: pilotSky.id,
      aircraftId: piper.id,
      departureAirport: "KOAK",
      arrivalAirport: "KSAN",
      departureTime: new Date("2026-06-20T14:00:00Z"),
      arrivalTime: new Date("2026-06-20T16:00:00Z"),
      availableSeats: 2,
      pricePerSeat: 180,
      status: "OPEN",
    },
  });

  // Completed flight for reviews seed
  const flightCompleted = await prisma.flight.upsert({
    where: { id: "seed-flight-completed" },
    update: {},
    create: {
      id: "seed-flight-completed",
      pilotId: pilotAce.id,
      aircraftId: cessna.id,
      departureAirport: "KSJC",
      arrivalAirport: "KSMF",
      departureTime: new Date("2026-05-01T10:00:00Z"),
      arrivalTime: new Date("2026-05-01T11:00:00Z"),
      availableSeats: 0,
      pricePerSeat: 200,
      status: "COMPLETED",
    },
  });

  // Bookings
  const bookingAlice = await prisma.booking.upsert({
    where: { id: "seed-booking-alice" },
    update: {},
    create: {
      id: "seed-booking-alice",
      flightId: flightSFOLAX.id,
      passengerId: passengerAlice.id,
      seatCount: 2,
      totalAmount: 500,
      status: "CONFIRMED",
    },
  });

  const bookingCompleted = await prisma.booking.upsert({
    where: { id: "seed-booking-completed" },
    update: {},
    create: {
      id: "seed-booking-completed",
      flightId: flightCompleted.id,
      passengerId: passengerBob.id,
      seatCount: 1,
      totalAmount: 200,
      status: "COMPLETED",
    },
  });

  // Review from completed booking
  await prisma.review.upsert({
    where: { id: "seed-review-bob-ace" },
    update: {},
    create: {
      id: "seed-review-bob-ace",
      bookingId: bookingCompleted.id,
      authorId: passengerBob.id,
      targetId: pilotAce.id,
      targetType: "PILOT",
      rating: 5,
      comment: "Fantastic flight, professional pilot. Highly recommend!",
    },
  });

  // Message thread
  await prisma.message.upsert({
    where: { id: "seed-msg-1" },
    update: {},
    create: {
      id: "seed-msg-1",
      bookingId: bookingAlice.id,
      senderId: passengerAlice.id,
      body: "Hi! Looking forward to the flight. What should I bring?",
      sentAt: new Date("2026-06-10T09:00:00Z"),
    },
  });

  await prisma.message.upsert({
    where: { id: "seed-msg-2" },
    update: {},
    create: {
      id: "seed-msg-2",
      bookingId: bookingAlice.id,
      senderId: pilotAce.id,
      body: "Welcome! Just bring yourself and a light jacket. We depart from GA terminal.",
      sentAt: new Date("2026-06-10T10:30:00Z"),
    },
  });

  // Pending booking from Bob on OAK-SAN
  await prisma.booking.upsert({
    where: { id: "seed-booking-bob" },
    update: {},
    create: {
      id: "seed-booking-bob",
      flightId: flightOAKSAN.id,
      passengerId: passengerBob.id,
      seatCount: 1,
      totalAmount: 180,
      status: "PENDING",
    },
  });

  console.log("Seed complete!");
  console.log("Pilot logins: ace.maverick@example.com / Pilot1234!");
  console.log("             sky.walker@example.com / Pilot1234!");
  console.log("Passenger:   alice.jones@example.com / Pass1234!");
  console.log("             bob.smith@example.com / Pass1234!");
  console.log("Admin:       admin@uberpilot.com / Admin1234!");
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());

import { auth } from "@/lib/auth";
import { NextResponse } from "next/server";

const PILOT_ROUTES = ["/dashboard/pilot", "/api/pilot"];
const PASSENGER_ROUTES = ["/dashboard/passenger"];
const PROTECTED_ROUTES = [
  "/dashboard",
  "/api/flights",
  "/api/bookings",
  "/api/reviews",
  "/api/messages",
  "/api/users",
];

export default auth((req) => {
  const { pathname } = req.nextUrl;
  const user = req.auth?.user;

  const isProtected = PROTECTED_ROUTES.some((p) => pathname.startsWith(p));
  if (isProtected && !user) {
    return NextResponse.redirect(new URL("/auth/signin", req.url));
  }

  if (user) {
    const isPilotRoute = PILOT_ROUTES.some((p) => pathname.startsWith(p));
    const isPassengerRoute = PASSENGER_ROUTES.some((p) => pathname.startsWith(p));

    if (isPilotRoute && user.role !== "PILOT" && user.role !== "ADMIN") {
      return NextResponse.json({ data: null, error: "Forbidden" }, { status: 403 });
    }
    if (isPassengerRoute && user.role !== "PASSENGER" && user.role !== "ADMIN") {
      return NextResponse.json({ data: null, error: "Forbidden" }, { status: 403 });
    }
  }

  return NextResponse.next();
});

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|auth/signin|auth/signup).*)"],
};

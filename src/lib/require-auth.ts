import { auth } from "@/lib/auth";
import { err } from "@/lib/response";
import type { Role } from "@/generated/prisma/enums";

export async function requireAuth(allowedRoles?: Role[]) {
  const session = await auth();
  if (!session?.user) return { session: null, response: err("Unauthorized", 401) };
  if (allowedRoles && !allowedRoles.includes(session.user.role)) {
    return { session: null, response: err("Forbidden", 403) };
  }
  return { session, response: null };
}

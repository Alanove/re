import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { canAccessReports, type Role } from "@/lib/roles";

export async function requireMember() {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session?.user) redirect("/login");
  const member = await prisma.member.findUnique({
    where: { userId: session.user.id },
    include: { household: true, user: true },
  });
  if (!member) redirect("/login");
  return { session, member };
}

export async function requireReports() {
  const ctx = await requireMember();
  const role: Role = ctx.member.role === "CHILD" || ctx.member.role === "ADULT" ? ctx.member.role : "OWNER";
  if (!canAccessReports(role)) redirect("/");
  return ctx;
}

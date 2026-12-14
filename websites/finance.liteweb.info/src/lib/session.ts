import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/db";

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

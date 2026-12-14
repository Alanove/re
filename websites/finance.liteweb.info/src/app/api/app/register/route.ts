import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { issueDeviceForUser } from "@/lib/app-link";

const bodySchema = z.object({
  name: z.string().trim().min(1).max(80),
  email: z.string().trim().email().max(320),
  password: z.string().min(8).max(128),
  householdName: z.string().trim().min(1).max(80),
});

function withCors(response: NextResponse) {
  response.headers.set("Access-Control-Allow-Origin", "*");
  response.headers.set("Access-Control-Allow-Headers", "Authorization, Content-Type");
  response.headers.set("Access-Control-Allow-Methods", "POST, OPTIONS");
  return response;
}

export function OPTIONS() {
  return withCors(new NextResponse(null, { status: 204 }));
}

export async function POST(request: NextRequest) {
  const parsed = bodySchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return withCors(NextResponse.json({ error: "Check the name, email, and password." }, { status: 400 }));
  }
  const email = parsed.data.email.toLowerCase();
  try {
    await auth.api.signUpEmail({
      body: { name: parsed.data.name, email, password: parsed.data.password },
      headers: request.headers,
    });
  } catch {
    return withCors(NextResponse.json({ error: "Could not create the account. That email may already be in use." }, { status: 400 }));
  }
  const user = await prisma.user.findUnique({ where: { email } });
  if (!user) {
    return withCors(NextResponse.json({ error: "Could not create the account." }, { status: 500 }));
  }
  await prisma.household.updateMany({
    where: { members: { some: { userId: user.id } } },
    data: { name: parsed.data.householdName },
  });
  await prisma.tenant.updateMany({
    where: { users: { some: { id: user.id } } },
    data: { name: parsed.data.householdName },
  });
  const device = await issueDeviceForUser(user.id);
  if (!device) {
    return withCors(NextResponse.json({ error: "The account was created but the session could not start." }, { status: 500 }));
  }
  return withCors(NextResponse.json({ token: device.token, kind: "tenant" }));
}

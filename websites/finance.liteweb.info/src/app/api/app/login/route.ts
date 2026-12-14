import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { issueDeviceForUser } from "@/lib/app-link";

const bodySchema = z.object({
  email: z.string().trim().email().max(320),
  password: z.string().min(1).max(128),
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
    return withCors(NextResponse.json({ error: "Check the email and password." }, { status: 400 }));
  }
  const email = parsed.data.email.toLowerCase();
  try {
    await auth.api.signInEmail({
      body: { email, password: parsed.data.password },
      headers: request.headers,
    });
  } catch {
    return withCors(NextResponse.json({ error: "Wrong email or password." }, { status: 401 }));
  }
  const user = await prisma.user.findUnique({ where: { email } });
  if (!user) {
    return withCors(NextResponse.json({ error: "Wrong email or password." }, { status: 401 }));
  }
  const device = await issueDeviceForUser(user.id);
  if (!device) {
    return withCors(NextResponse.json({ error: "This account has no family yet." }, { status: 404 }));
  }
  return withCors(NextResponse.json({ token: device.token, kind: "tenant" }));
}

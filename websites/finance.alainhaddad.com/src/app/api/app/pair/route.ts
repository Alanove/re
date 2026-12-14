import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { allowPairAttempt, appOrigin, redeemPairingCode, snapshotForHousehold } from "@/lib/app-link";

const bodySchema = z.object({
  code: z.string().trim().min(20).max(200),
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
  const ip = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "local";
  if (!allowPairAttempt(ip)) {
    return withCors(NextResponse.json({ error: "Too many attempts. Wait a minute." }, { status: 429 }));
  }
  const parsed = bodySchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return withCors(NextResponse.json({ error: "That code is not valid." }, { status: 400 }));
  }
  const redeemed = await redeemPairingCode(parsed.data.code);
  if (!redeemed) {
    return withCors(NextResponse.json({ error: "That code has expired. Show a new one on the site." }, { status: 401 }));
  }
  const snapshot = await snapshotForHousehold(redeemed.householdId, redeemed.userId);
  if (!snapshot) {
    return withCors(NextResponse.json({ error: "The household is missing." }, { status: 404 }));
  }
  return withCors(NextResponse.json({ token: redeemed.token, origin: appOrigin(), kind: "family", snapshot }));
}

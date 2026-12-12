import { NextRequest, NextResponse } from "next/server";
import { bearerToken, householdForToken } from "@/lib/app-link";

function withCors(response: NextResponse) {
  response.headers.set("Access-Control-Allow-Origin", "*");
  response.headers.set("Access-Control-Allow-Headers", "Authorization, Content-Type");
  response.headers.set("Access-Control-Allow-Methods", "GET, OPTIONS");
  return response;
}

export function OPTIONS() {
  return withCors(new NextResponse(null, { status: 204 }));
}

export async function GET(request: NextRequest) {
  const token = bearerToken(request.headers.get("authorization"));
  if (!token) {
    return withCors(NextResponse.json({ error: "Sign in from the phone again." }, { status: 401 }));
  }
  const snapshot = await householdForToken(token);
  if (!snapshot) {
    return withCors(NextResponse.json({ error: "This phone is no longer connected." }, { status: 401 }));
  }
  return withCors(NextResponse.json({ snapshot }));
}

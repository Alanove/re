import { NextRequest, NextResponse } from "next/server";
import { bearerToken } from "@/lib/app-link";
import { deviceContextForToken, parseAppActionBody, runAppAction } from "@/lib/app-actions";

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
  const token = bearerToken(request.headers.get("authorization"));
  if (!token) return withCors(NextResponse.json({ ok: false, error: "Sign in again." }, { status: 401 }));
  const ctx = await deviceContextForToken(token);
  if (!ctx) return withCors(NextResponse.json({ ok: false, error: "This sign-in is no longer valid." }, { status: 401 }));
  const parsed = parseAppActionBody(await request.json().catch(() => null));
  if (!parsed.success) {
    return withCors(NextResponse.json({ ok: false, error: "That action is not valid." }, { status: 400 }));
  }
  const result = await runAppAction(ctx, parsed.data.action, parsed.data.payload);
  return withCors(NextResponse.json(result, { status: result.ok ? 200 : 400 }));
}

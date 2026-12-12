export const PAIRING_TTL_MS = 10 * 60 * 1000;

export type PairingPayload = {
  origin: string;
  code: string;
};

function bytesToBase64Url(bytes: Uint8Array): string {
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replaceAll("+", "-").replaceAll("/", "_").replaceAll("=", "");
}

export function randomSecret(): string {
  return bytesToBase64Url(crypto.getRandomValues(new Uint8Array(32)));
}

export async function sha256Hex(value: string): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value));
  return [...new Uint8Array(digest)].map((byte) => byte.toString(16).padStart(2, "0")).join("");
}

export function encodePairingPayload(payload: PairingPayload): string {
  const origin = new URL(payload.origin).origin;
  return JSON.stringify({ origin, code: payload.code });
}

export function decodePairingPayload(raw: string): PairingPayload | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  try {
    const parsed = JSON.parse(trimmed) as { origin?: unknown; code?: unknown };
    if (typeof parsed.origin === "string" && typeof parsed.code === "string" && parsed.code.length >= 20) {
      return { origin: new URL(parsed.origin).origin, code: parsed.code };
    }
  } catch {
    // Fall through to a URL-shaped code.
  }
  try {
    const url = new URL(trimmed);
    const code = url.searchParams.get("code");
    if (code && code.length >= 20) return { origin: url.origin, code };
  } catch {
    return null;
  }
  return null;
}

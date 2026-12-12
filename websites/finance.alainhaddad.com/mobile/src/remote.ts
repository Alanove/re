import { decodePairingPayload, type HomeView, type HouseholdSnapshot } from "@local/family-finance";

const KEY = "family-finance.remote";

export type RemoteSession = { origin: string; token: string };

export function readRemote(): RemoteSession | null {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as RemoteSession;
    if (!parsed.origin || !parsed.token) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function clearRemote() {
  localStorage.removeItem(KEY);
}

export async function connectWithCode(raw: string): Promise<HouseholdSnapshot> {
  const payload = decodePairingPayload(raw);
  if (!payload) throw new Error("That code is not valid.");
  const response = await fetch(`${payload.origin}/api/app/pair`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ code: payload.code }),
  });
  const body = (await response.json().catch(() => null)) as { error?: string; token?: string; snapshot?: HouseholdSnapshot } | null;
  if (!response.ok || !body?.token || !body.snapshot) {
    throw new Error(body?.error || "Could not connect to the site.");
  }
  localStorage.setItem(KEY, JSON.stringify({ origin: payload.origin, token: body.token }));
  return body.snapshot;
}

export async function loadRemoteHome(): Promise<HomeView | null> {
  const saved = readRemote();
  if (!saved) return null;
  const response = await fetch(`${saved.origin}/api/app/home`, {
    headers: { Authorization: `Bearer ${saved.token}` },
  });
  if (response.status === 404) return null;
  if (!response.ok) {
    clearRemote();
    return null;
  }
  const body = (await response.json()) as { home: HomeView };
  return body.home ?? null;
}

export async function loadRemoteHousehold(): Promise<{ origin: string; snapshot: HouseholdSnapshot } | null> {
  const saved = readRemote();
  if (!saved) return null;
  const response = await fetch(`${saved.origin}/api/app/household`, {
    headers: { Authorization: `Bearer ${saved.token}` },
  });
  if (!response.ok) {
    clearRemote();
    return null;
  }
  const body = (await response.json()) as { snapshot: HouseholdSnapshot };
  return { origin: saved.origin, snapshot: body.snapshot };
}

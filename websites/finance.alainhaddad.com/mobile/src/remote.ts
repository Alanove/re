import {
  loadConnectorHome,
  loginTenant,
  pairConnector,
  registerTenant,
  type HomeView,
  type HouseholdSnapshot,
  type RemoteSession,
  type TenantAccountInput,
} from "@local/family-finance";

const KEY = "family-finance.remote";

export type { RemoteSession };

export function readRemote(): RemoteSession | null {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as RemoteSession;
    if (!parsed.origin || !parsed.token) return null;
    return { origin: parsed.origin, token: parsed.token, kind: parsed.kind === "tenant" ? "tenant" : "family" };
  } catch {
    return null;
  }
}

export function clearRemote() {
  localStorage.removeItem(KEY);
}

function saveRemote(session: RemoteSession) {
  localStorage.setItem(KEY, JSON.stringify(session));
}

export async function connectWithCode(raw: string): Promise<RemoteSession> {
  const session = await pairConnector(raw);
  saveRemote(session);
  return session;
}

export async function signUpOnline(origin: string, input: TenantAccountInput): Promise<RemoteSession> {
  const session = await registerTenant(origin, input);
  saveRemote(session);
  return session;
}

export async function signInOnline(origin: string, input: { email: string; password: string }): Promise<RemoteSession> {
  const session = await loginTenant(origin, input);
  saveRemote(session);
  return session;
}

export async function loadRemoteHome(): Promise<HomeView | null> {
  const saved = readRemote();
  if (!saved) return null;
  try {
    return await loadConnectorHome(saved);
  } catch {
    return null;
  }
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

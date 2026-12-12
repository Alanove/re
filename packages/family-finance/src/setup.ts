import { hashPassword, verifyPassword } from "./password.js";
import { setupInputSchema, type HouseholdSnapshot, type HouseholdStore, type SetupInput } from "./types.js";

export class BooksError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "BooksError";
  }
}

function firstIssue(error: { issues: Array<{ message: string }> }): string {
  return error.issues[0]?.message ?? "Check the form and try again.";
}

export async function setupHousehold(store: HouseholdStore, input: SetupInput): Promise<HouseholdSnapshot> {
  const parsed = setupInputSchema.safeParse(input);
  if (!parsed.success) throw new BooksError(firstIssue(parsed.error));
  if (await store.hasHousehold()) {
    throw new BooksError("This phone already has a household.");
  }
  const passwordHash = await hashPassword(parsed.data.password);
  return store.createHousehold(parsed.data, passwordHash);
}

export async function unlockHousehold(
  store: HouseholdStore,
  email: string,
  password: string,
): Promise<{ token: string; snapshot: HouseholdSnapshot }> {
  const account = await store.findAccountByEmail(email.trim().toLowerCase());
  if (!account || !(await verifyPassword(password, account.passwordHash))) {
    throw new BooksError("Email or password is wrong.");
  }
  const session = await store.createSession(account.userId);
  const snapshot = await store.readSnapshot();
  if (!snapshot) throw new BooksError("This phone has no household yet.");
  return { token: session.token, snapshot };
}

export async function restoreSession(store: HouseholdStore, token: string): Promise<HouseholdSnapshot | null> {
  const session = await store.readSession(token);
  if (!session) return null;
  if (Date.parse(session.expiresAt) <= Date.now()) {
    await store.deleteSession(token);
    return null;
  }
  return store.readSnapshot();
}

import { DEFAULT_BILLABLE, starterCategories } from "./catalog.js";
import { SQLITE_SCHEMA } from "./schema.js";
import type { HouseholdSnapshot, HouseholdStore, ParsedSetup, StoredAccount, StoredSession } from "./types.js";

export type SqlValue = string | number | null;

export interface SqlExecutor {
  exec(sql: string): Promise<void>;
  run(sql: string, params?: SqlValue[]): Promise<void>;
  all<T extends Record<string, unknown>>(sql: string, params?: SqlValue[]): Promise<T[]>;
  transaction<T>(fn: () => Promise<T>): Promise<T>;
}

type Statement = {
  bind(params?: unknown[]): void;
  step(): boolean;
  getAsObject(): Record<string, unknown>;
  free(): void;
};

export type SqlJsLike = {
  run(sql: string, params?: unknown[]): void;
  exec(sql: string): void;
  prepare(sql: string): Statement;
};

export function createSqlJsExecutor(db: SqlJsLike): SqlExecutor {
  return {
    async exec(sql: string) {
      db.exec(sql);
    },
    async run(sql: string, params: SqlValue[] = []) {
      db.run(sql, params);
    },
    async all<T extends Record<string, unknown>>(sql: string, params: SqlValue[] = []) {
      const statement = db.prepare(sql);
      try {
        statement.bind(params);
        const rows: T[] = [];
        while (statement.step()) rows.push(statement.getAsObject() as T);
        return rows;
      } finally {
        statement.free();
      }
    },
    async transaction<T>(fn: () => Promise<T>) {
      db.run("BEGIN");
      try {
        const result = await fn();
        db.run("COMMIT");
        return result;
      } catch (error) {
        db.run("ROLLBACK");
        throw error;
      }
    },
  };
}

function id(): string {
  return crypto.randomUUID();
}

function now(): string {
  return new Date().toISOString();
}

function flag(value: unknown): boolean {
  return Number(value) === 1;
}

export async function ensureSqliteSchema(db: SqlExecutor): Promise<void> {
  await db.exec("PRAGMA foreign_keys = ON");
  const existing = await db.all<{ name: string }>(
    "SELECT name FROM sqlite_master WHERE type = 'table' AND name = 'SchemaMeta'",
  );
  if (existing.length === 0) {
    await db.exec(SQLITE_SCHEMA);
    await db.run("INSERT INTO SchemaMeta (id, version) VALUES (1, 1)");
  }
}

type HouseholdRow = {
  id: string;
  name: string;
  currency: string;
  booksCurrency: string;
  displayCurrency: string;
  entryCurrency: string;
  invoiceTaxBps: number;
  invoiceBrandName: string;
};

async function readSnapshot(db: SqlExecutor): Promise<HouseholdSnapshot | null> {
  const households = await db.all<HouseholdRow>("SELECT * FROM Household LIMIT 1");
  const household = households[0];
  if (!household) return null;

  const owners = await db.all<{
    userId: string;
    memberId: string;
    name: string;
    email: string;
    role: string;
  }>(
    `SELECT Member.userId as userId, Member.id as memberId, User.name as name, User.email as email, Member.role as role
     FROM Member JOIN User ON User.id = Member.userId
     WHERE Member.householdId = ? AND Member.role = 'OWNER'
     LIMIT 1`,
    [household.id],
  );
  const owner = owners[0];
  if (!owner) return null;

  const categories = await db.all<{
    id: string;
    name: string;
    kind: string;
    requiresBusiness: number;
    excludeFromSpending: number;
  }>("SELECT id, name, kind, requiresBusiness, excludeFromSpending FROM Category WHERE householdId = ? ORDER BY name", [
    household.id,
  ]);
  const billable = await db.all<{ id: string; name: string; defaultPrice: number }>(
    "SELECT id, name, defaultPrice FROM BillableCategory WHERE householdId = ? ORDER BY name",
    [household.id],
  );
  const places = await db.all<{ id: string; name: string; kind: string }>(
    "SELECT id, name, kind FROM MoneyPlace WHERE memberId = ? LIMIT 1",
    [owner.memberId],
  );

  return {
    household: {
      id: household.id,
      name: household.name,
      currency: household.currency,
      booksCurrency: household.booksCurrency,
      displayCurrency: household.displayCurrency,
      entryCurrency: household.entryCurrency,
      invoiceTaxBps: Number(household.invoiceTaxBps),
      invoiceBrandName: household.invoiceBrandName,
    },
    owner,
    categories: categories.map((row) => ({
      id: row.id,
      name: row.name,
      kind: row.kind,
      requiresBusiness: flag(row.requiresBusiness),
      excludeFromSpending: flag(row.excludeFromSpending),
    })),
    billableCategories: billable.map((row) => ({
      id: row.id,
      name: row.name,
      defaultPrice: Number(row.defaultPrice),
    })),
    ownPlace: places[0] ?? null,
  };
}

export function createSqliteHouseholdStore(db: SqlExecutor): HouseholdStore & SqlExecutor {
  return {
    async exec(sql) {
      await db.exec(sql);
    },

    async run(sql, params) {
      await db.run(sql, params);
    },

    async all<T extends Record<string, unknown>>(sql: string, params?: SqlValue[]) {
      return db.all<T>(sql, params);
    },

    async transaction<T>(fn: () => Promise<T>) {
      return db.transaction(fn);
    },

    async hasHousehold() {
      const rows = await db.all<{ count: number }>("SELECT COUNT(*) as count FROM Household");
      return Number(rows[0]?.count ?? 0) > 0;
    },

    async createHousehold(input: ParsedSetup, passwordHash: string) {
      const stamp = now();
      const userId = id();
      const householdId = id();
      const memberId = id();
      await db.transaction(async () => {
        await db.run(
          `INSERT INTO User (id, name, email, emailVerified, image, createdAt, updatedAt) VALUES (?, ?, ?, 1, NULL, ?, ?)`,
          [userId, input.name, input.email, stamp, stamp],
        );
        await db.run(
          `INSERT INTO Account (id, accountId, providerId, userId, password, createdAt, updatedAt)
           VALUES (?, ?, 'credential', ?, ?, ?, ?)`,
          [id(), userId, userId, passwordHash, stamp, stamp],
        );
        await db.run(
          `INSERT INTO Household (id, name, currency, booksCurrency, displayCurrency, entryCurrency, invoiceTaxBps, invoiceBrandName, createdAt, updatedAt)
           VALUES (?, ?, ?, ?, ?, ?, 0, ?, ?, ?)`,
          [
            householdId,
            input.householdName,
            input.booksCurrency,
            input.booksCurrency,
            input.displayCurrency,
            input.entryCurrency,
            input.invoiceBrandName,
            stamp,
            stamp,
          ],
        );
        await db.run(
          `INSERT INTO Member (id, householdId, userId, role, displayName, createdAt, updatedAt) VALUES (?, ?, ?, 'OWNER', ?, ?, ?)`,
          [memberId, householdId, userId, input.name, stamp, stamp],
        );
        for (const category of starterCategories()) {
          await db.run(
            `INSERT INTO Category (id, householdId, name, kind, requiresBusiness, excludeFromSpending, createdAt, updatedAt)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
            [
              id(),
              householdId,
              category.name,
              category.kind,
              category.requiresBusiness ? 1 : 0,
              category.excludeFromSpending ? 1 : 0,
              stamp,
              stamp,
            ],
          );
        }
        for (const row of DEFAULT_BILLABLE) {
          await db.run(
            `INSERT INTO BillableCategory (id, householdId, name, defaultPrice, createdAt, updatedAt) VALUES (?, ?, ?, ?, ?, ?)`,
            [id(), householdId, row.name, row.defaultPrice, stamp, stamp],
          );
        }
        await db.run(
          `INSERT INTO MoneyPlace (id, householdId, memberId, name, kind, note, openingBalance, createdAt, updatedAt)
           VALUES (?, ?, ?, ?, 'OWN', '', 0, ?, ?)`,
          [id(), householdId, memberId, input.name, stamp, stamp],
        );
      });
      const snapshot = await readSnapshot(db);
      if (!snapshot) throw new Error("The household was not saved.");
      return snapshot;
    },

    readSnapshot() {
      return readSnapshot(db);
    },

    async findAccountByEmail(email: string): Promise<StoredAccount | null> {
      const rows = await db.all<{ userId: string; email: string; passwordHash: string | null }>(
        `SELECT User.id as userId, User.email as email, Account.password as passwordHash
         FROM User JOIN Account ON Account.userId = User.id
         WHERE User.email = ? AND Account.providerId = 'credential'
         LIMIT 1`,
        [email],
      );
      const row = rows[0];
      if (!row?.passwordHash) return null;
      return { userId: row.userId, email: row.email, passwordHash: row.passwordHash };
    },

    async createSession(userId: string): Promise<StoredSession> {
      const stamp = now();
      const token = crypto.randomUUID();
      const expiresAt = new Date(Date.now() + 365 * 24 * 60 * 60 * 1000).toISOString();
      await db.run(
        `INSERT INTO Session (id, expiresAt, token, createdAt, updatedAt, userId) VALUES (?, ?, ?, ?, ?, ?)`,
        [id(), expiresAt, token, stamp, stamp, userId],
      );
      return { token, userId, expiresAt };
    },

    async readSession(token: string): Promise<StoredSession | null> {
      const rows = await db.all<StoredSession>(
        "SELECT token, userId, expiresAt FROM Session WHERE token = ? LIMIT 1",
        [token],
      );
      return rows[0] ?? null;
    },

    async deleteSession(token: string) {
      await db.run("DELETE FROM Session WHERE token = ?", [token]);
    },
  };
}

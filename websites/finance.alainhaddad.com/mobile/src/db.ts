import { Capacitor } from "@capacitor/core";
import {
  createSqlJsExecutor,
  createSqliteHouseholdStore,
  ensureSqliteSchema,
  type SqlExecutor,
  type SqlJsLike,
} from "@local/family-finance/sqlite";
import type { HouseholdStore } from "@local/family-finance";

const STORE = "family-finance";
const FILE = "books.sqlite";

async function idb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(STORE, 1);
    request.onupgradeneeded = () => request.result.createObjectStore("files");
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

async function readFile(): Promise<Uint8Array | null> {
  const database = await idb();
  return new Promise((resolve, reject) => {
    const request = database.transaction("files").objectStore("files").get(FILE);
    request.onsuccess = () => resolve((request.result as Uint8Array | undefined) ?? null);
    request.onerror = () => reject(request.error);
  });
}

async function writeFile(bytes: Uint8Array) {
  const database = await idb();
  await new Promise<void>((resolve, reject) => {
    const request = database.transaction("files", "readwrite").objectStore("files").put(bytes, FILE);
    request.onsuccess = () => resolve();
    request.onerror = () => reject(request.error);
  });
}

type InitSql = (config: { locateFile: (file: string) => string }) => Promise<{
  Database: new (data?: Uint8Array) => SqlJsLike & { export(): Uint8Array };
}>;

function unwrapInit(value: unknown): InitSql | null {
  if (typeof value === "function") return value as InitSql;
  if (value && typeof value === "object" && "default" in value) return unwrapInit((value as { default: unknown }).default);
  return null;
}

async function openWeb(): Promise<{ store: HouseholdStore; save: () => Promise<void> }> {
  const [script, wasm] = await Promise.all([import("sql.js/dist/sql-wasm-browser.js"), import("sql.js/dist/sql-wasm-browser.wasm?url")]);
  const initSqlJs = unwrapInit(script);
  const wasmUrl = (wasm as { default: string }).default;
  if (!initSqlJs || !wasmUrl) throw new Error("Could not load the local database.");
  const SQL = await initSqlJs({ locateFile: () => wasmUrl });
  const saved = await readFile();
  const database = saved ? new SQL.Database(saved) : new SQL.Database();
  const executor = createSqlJsExecutor(database as unknown as SqlJsLike);
  await ensureSqliteSchema(executor);
  return {
    store: createSqliteHouseholdStore(executor),
    save: async () => writeFile(database.export()),
  };
}

async function openNative(): Promise<{ store: HouseholdStore; save: () => Promise<void> }> {
  const { CapacitorSQLite, SQLiteConnection } = await import("@capacitor-community/sqlite");
  const sqlite = new SQLiteConnection(CapacitorSQLite);
  const connection = await sqlite.createConnection("familyfinance", false, "no-encryption", 1, false);
  await connection.open();
  const executor: SqlExecutor = {
    async exec(sql) {
      await connection.execute(sql, false);
    },
    async run(sql, params = []) {
      await connection.run(sql, params, false);
    },
    async all<T extends Record<string, unknown>>(sql: string, params: Array<string | number | null> = []) {
      const result = await connection.query(sql, params);
      return (result.values ?? []) as T[];
    },
    async transaction(fn) {
      await connection.execute("BEGIN", false);
      try {
        const result = await fn();
        await connection.execute("COMMIT", false);
        return result;
      } catch (error) {
        await connection.execute("ROLLBACK", false);
        throw error;
      }
    },
  };
  await ensureSqliteSchema(executor);
  return { store: createSqliteHouseholdStore(executor), save: async () => undefined };
}

export function openBooks() {
  return Capacitor.isNativePlatform() ? openNative() : openWeb();
}

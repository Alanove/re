import type { HouseholdStore } from "./types.js";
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
export declare function createSqlJsExecutor(db: SqlJsLike): SqlExecutor;
export declare function ensureSqliteSchema(db: SqlExecutor): Promise<void>;
export declare function createSqliteHouseholdStore(db: SqlExecutor): HouseholdStore & SqlExecutor;
export {};

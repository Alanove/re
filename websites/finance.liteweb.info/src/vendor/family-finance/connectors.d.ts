import type { Books, RemoteSession } from "./books.js";
import type { HomeView } from "./home.js";
import type { HouseholdStore } from "./types.js";
export type BooksActionResult = {
    ok: true;
    message?: string;
} | {
    ok: false;
    error: string;
};
export type BooksWithActions = Books & {
    runAction(action: string, payload?: string): Promise<BooksActionResult>;
    refreshHome(): Promise<HomeView>;
};
export declare function createApiBooks(session: RemoteSession): BooksWithActions;
export declare function createSqliteBooks(store: HouseholdStore, save: () => Promise<void>): BooksWithActions;

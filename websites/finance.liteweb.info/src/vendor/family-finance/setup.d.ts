import { type HouseholdSnapshot, type HouseholdStore, type SetupInput } from "./types.js";
export declare class BooksError extends Error {
    constructor(message: string);
}
export declare function setupHousehold(store: HouseholdStore, input: SetupInput): Promise<HouseholdSnapshot>;
export declare function unlockHousehold(store: HouseholdStore, email: string, password: string): Promise<{
    token: string;
    snapshot: HouseholdSnapshot;
}>;
export declare function restoreSession(store: HouseholdStore, token: string): Promise<HouseholdSnapshot | null>;

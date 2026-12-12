import { z } from "zod";
export declare const setupInputSchema: z.ZodObject<{
    householdName: z.ZodDefault<z.ZodString>;
    name: z.ZodString;
    email: z.ZodPipe<z.ZodPipe<z.ZodString, z.ZodTransform<string, string>>, z.ZodString>;
    password: z.ZodString;
    booksCurrency: z.ZodDefault<z.ZodPipe<z.ZodPipe<z.ZodPipe<z.ZodString, z.ZodTransform<string, string>>, z.ZodString>, z.ZodString>>;
    displayCurrency: z.ZodDefault<z.ZodPipe<z.ZodPipe<z.ZodPipe<z.ZodString, z.ZodTransform<string, string>>, z.ZodString>, z.ZodString>>;
    entryCurrency: z.ZodDefault<z.ZodPipe<z.ZodPipe<z.ZodPipe<z.ZodString, z.ZodTransform<string, string>>, z.ZodString>, z.ZodString>>;
    invoiceBrandName: z.ZodDefault<z.ZodString>;
}, z.core.$strip>;
export type SetupInput = z.input<typeof setupInputSchema>;
export type ParsedSetup = z.output<typeof setupInputSchema>;
export type HouseholdSnapshot = {
    household: {
        id: string;
        name: string;
        currency: string;
        booksCurrency: string;
        displayCurrency: string;
        entryCurrency: string;
        invoiceTaxBps: number;
        invoiceBrandName: string;
    };
    owner: {
        userId: string;
        memberId: string;
        name: string;
        email: string;
        role: string;
    };
    categories: Array<{
        id: string;
        name: string;
        kind: string;
        requiresBusiness: boolean;
        excludeFromSpending: boolean;
    }>;
    billableCategories: Array<{
        id: string;
        name: string;
        defaultPrice: number;
    }>;
    ownPlace: {
        id: string;
        name: string;
        kind: string;
    } | null;
};
export type StoredAccount = {
    userId: string;
    email: string;
    passwordHash: string;
};
export type StoredSession = {
    token: string;
    userId: string;
    expiresAt: string;
};
export interface HouseholdStore {
    hasHousehold(): Promise<boolean>;
    createHousehold(input: ParsedSetup, passwordHash: string): Promise<HouseholdSnapshot>;
    readSnapshot(): Promise<HouseholdSnapshot | null>;
    findAccountByEmail(email: string): Promise<StoredAccount | null>;
    createSession(userId: string): Promise<StoredSession>;
    readSession(token: string): Promise<StoredSession | null>;
    deleteSession(token: string): Promise<void>;
}

import type { HomeView } from "./home.js";
import type { IncomeReportRow, SpendingReportRow } from "./reports.js";
import type { HouseholdSnapshot } from "./types.js";
/** Where the books are stored. Screens depend on this, not on a database or a host name. */
export type ConnectorKind = "sqlite" | "family" | "tenant";
export interface Books {
    readonly kind: ConnectorKind;
    home(): Promise<HomeView>;
    /** Latest income and expenses. `query` keeps rows whose label or detail contains that text. */
    activity(query?: string): Promise<HomeView["activity"]>;
    /** All spending rows used by category reports. */
    spending(): Promise<SpendingReportRow[]>;
    /** All income rows used by kind reports. */
    income(): Promise<IncomeReportRow[]>;
}
/** Default online service for sign up and login. Passed into the tenant connector by the first screen. */
export declare const DEFAULT_TENANT_ORIGIN = "https://finance.liteweb.info";
export type RemoteSession = {
    origin: string;
    token: string;
    kind: "family" | "tenant";
};
export type TenantAccountInput = {
    name: string;
    email: string;
    password: string;
    householdName: string;
};
export declare function registerTenant(origin: string, input: TenantAccountInput): Promise<RemoteSession>;
export declare function loginTenant(origin: string, input: {
    email: string;
    password: string;
}): Promise<RemoteSession>;
export declare function pairConnector(raw: string): Promise<RemoteSession>;
export declare function loadConnectorActivity(session: RemoteSession, query?: string): Promise<HomeView["activity"]>;
export declare function loadConnectorIncome(session: RemoteSession): Promise<IncomeReportRow[]>;
export declare function loadConnectorSpending(session: RemoteSession): Promise<SpendingReportRow[]>;
export declare function loadConnectorHome(session: RemoteSession): Promise<HomeView>;
export declare function homeFromSnapshot(snapshot: HouseholdSnapshot): HomeView;

import { decodePairingPayload } from "./pairing.js";
/** Default online service for sign up and login. Passed into the tenant connector by the first screen. */
export const DEFAULT_TENANT_ORIGIN = "https://finance.liteweb.info";
async function postJson(url, body) {
    let response;
    try {
        response = await fetch(url, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(body),
        });
    }
    catch {
        throw new Error("Could not reach the online books. Try again when you are online.");
    }
    const payload = (await response.json().catch(() => null));
    if (!response.ok)
        throw new Error(payload?.error || "The server could not complete that.");
    if (!payload)
        throw new Error("The server sent an empty response.");
    return payload;
}
export async function registerTenant(origin, input) {
    const body = await postJson(`${origin}/api/app/register`, input);
    if (!body.token)
        throw new Error("The server did not start a session.");
    return { origin, token: body.token, kind: "tenant" };
}
export async function loginTenant(origin, input) {
    const body = await postJson(`${origin}/api/app/login`, input);
    if (!body.token)
        throw new Error("Wrong email or password.");
    return { origin, token: body.token, kind: "tenant" };
}
export async function pairConnector(raw) {
    const payload = decodePairingPayload(raw);
    if (!payload)
        throw new Error("That code is not valid.");
    const body = await postJson(`${payload.origin}/api/app/pair`, { code: payload.code });
    if (!body.token)
        throw new Error("That code has expired. Show a new one on the site.");
    const kind = body.kind === "tenant" ? "tenant" : "family";
    return { origin: payload.origin, token: body.token, kind };
}
export async function loadConnectorActivity(session, query) {
    const search = query?.trim() ? `?q=${encodeURIComponent(query.trim())}` : "";
    let response;
    try {
        response = await fetch(`${session.origin}/api/app/activity${search}`, {
            headers: { Authorization: `Bearer ${session.token}` },
        });
    }
    catch {
        throw new Error("Could not reach the online books. Try again when you are online.");
    }
    const body = (await response.json().catch(() => null));
    if (!response.ok || !body || !Array.isArray(body.activity)) {
        throw new Error(body?.error || "Could not load activity.");
    }
    return body.activity.map((row) => ({
        id: String(row.id ?? ""),
        label: String(row.label ?? ""),
        detail: String(row.detail ?? ""),
        amount: Number(row.amount) || 0,
        positive: Boolean(row.positive),
    }));
}
function mapSpendingRow(row) {
    return {
        amount: Number(row?.amount) || 0,
        date: String(row?.date ?? ""),
        categoryId: String(row?.categoryId ?? ""),
        categoryName: String(row?.categoryName ?? ""),
        excludeFromSpending: Boolean(row?.excludeFromSpending),
        isCardPayoff: Boolean(row?.isCardPayoff),
    };
}
function mapIncomeRow(row) {
    return {
        amount: Number(row?.amount) || 0,
        date: String(row?.date ?? ""),
        kind: String(row?.kind ?? ""),
    };
}
export async function loadConnectorIncome(session) {
    let response;
    try {
        response = await fetch(`${session.origin}/api/app/income`, {
            headers: { Authorization: `Bearer ${session.token}` },
        });
    }
    catch {
        throw new Error("Could not reach the online books. Try again when you are online.");
    }
    const body = (await response.json().catch(() => null));
    if (!response.ok || !body || !Array.isArray(body.income)) {
        throw new Error(body?.error || "Could not load income.");
    }
    return body.income.map((row) => mapIncomeRow(row));
}
export async function loadConnectorSpending(session) {
    let response;
    try {
        response = await fetch(`${session.origin}/api/app/spending`, {
            headers: { Authorization: `Bearer ${session.token}` },
        });
    }
    catch {
        throw new Error("Could not reach the online books. Try again when you are online.");
    }
    const body = (await response.json().catch(() => null));
    if (!response.ok || !body || !Array.isArray(body.spending)) {
        throw new Error(body?.error || "Could not load spending.");
    }
    return body.spending.map((row) => mapSpendingRow(row));
}
export async function loadConnectorHome(session) {
    let response;
    try {
        response = await fetch(`${session.origin}/api/app/home`, {
            headers: { Authorization: `Bearer ${session.token}` },
        });
    }
    catch {
        throw new Error("Could not reach the online books. Try again when you are online.");
    }
    const body = (await response.json().catch(() => null));
    if (!response.ok || !body?.home)
        throw new Error(body?.error || "Could not open the books.");
    return body.home;
}
export function homeFromSnapshot(snapshot) {
    const currency = snapshot.household.booksCurrency || snapshot.household.currency || "USD";
    return {
        monthLabel: "",
        currency,
        householdName: snapshot.household.name,
        cash: 0,
        places: snapshot.ownPlace
            ? [{ id: snapshot.ownPlace.id, name: snapshot.ownPlace.name, balance: 0, yours: true }]
            : [],
        safe: 0,
        safeNote: "On this phone.",
        safeRows: [],
        owed: 0,
        position: 0,
        settle: [],
        invoices: [],
        activity: [],
        comingUp: [],
        forecast: null,
        debts: [],
        categories: snapshot.categories.map((category) => ({ id: category.id, name: category.name })),
    };
}

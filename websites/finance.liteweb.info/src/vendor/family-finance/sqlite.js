import { DEFAULT_BILLABLE, starterCategories } from "./catalog.js";
import { SQLITE_SCHEMA } from "./schema.js";
export function createSqlJsExecutor(db) {
    return {
        async exec(sql) {
            db.exec(sql);
        },
        async run(sql, params = []) {
            db.run(sql, params);
        },
        async all(sql, params = []) {
            const statement = db.prepare(sql);
            try {
                statement.bind(params);
                const rows = [];
                while (statement.step())
                    rows.push(statement.getAsObject());
                return rows;
            }
            finally {
                statement.free();
            }
        },
        async transaction(fn) {
            db.run("BEGIN");
            try {
                const result = await fn();
                db.run("COMMIT");
                return result;
            }
            catch (error) {
                db.run("ROLLBACK");
                throw error;
            }
        },
    };
}
function id() {
    return crypto.randomUUID();
}
function now() {
    return new Date().toISOString();
}
function flag(value) {
    return Number(value) === 1;
}
export async function ensureSqliteSchema(db) {
    await db.exec("PRAGMA foreign_keys = ON");
    const existing = await db.all("SELECT name FROM sqlite_master WHERE type = 'table' AND name = 'SchemaMeta'");
    if (existing.length === 0) {
        await db.exec(SQLITE_SCHEMA);
        await db.run("INSERT INTO SchemaMeta (id, version) VALUES (1, 1)");
    }
}
async function readSnapshot(db) {
    const households = await db.all("SELECT * FROM Household LIMIT 1");
    const household = households[0];
    if (!household)
        return null;
    const owners = await db.all(`SELECT Member.userId as userId, Member.id as memberId, User.name as name, User.email as email, Member.role as role
     FROM Member JOIN User ON User.id = Member.userId
     WHERE Member.householdId = ? AND Member.role = 'OWNER'
     LIMIT 1`, [household.id]);
    const owner = owners[0];
    if (!owner)
        return null;
    const categories = await db.all("SELECT id, name, kind, requiresBusiness, excludeFromSpending FROM Category WHERE householdId = ? ORDER BY name", [
        household.id,
    ]);
    const billable = await db.all("SELECT id, name, defaultPrice FROM BillableCategory WHERE householdId = ? ORDER BY name", [household.id]);
    const places = await db.all("SELECT id, name, kind FROM MoneyPlace WHERE memberId = ? LIMIT 1", [owner.memberId]);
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
export function createSqliteHouseholdStore(db) {
    return {
        async exec(sql) {
            await db.exec(sql);
        },
        async run(sql, params) {
            await db.run(sql, params);
        },
        async all(sql, params) {
            return db.all(sql, params);
        },
        async transaction(fn) {
            return db.transaction(fn);
        },
        async hasHousehold() {
            const rows = await db.all("SELECT COUNT(*) as count FROM Household");
            return Number(rows[0]?.count ?? 0) > 0;
        },
        async createHousehold(input, passwordHash) {
            const stamp = now();
            const userId = id();
            const householdId = id();
            const memberId = id();
            await db.transaction(async () => {
                await db.run(`INSERT INTO User (id, name, email, emailVerified, image, createdAt, updatedAt) VALUES (?, ?, ?, 1, NULL, ?, ?)`, [userId, input.name, input.email, stamp, stamp]);
                await db.run(`INSERT INTO Account (id, accountId, providerId, userId, password, createdAt, updatedAt)
           VALUES (?, ?, 'credential', ?, ?, ?, ?)`, [id(), userId, userId, passwordHash, stamp, stamp]);
                await db.run(`INSERT INTO Household (id, name, currency, booksCurrency, displayCurrency, entryCurrency, invoiceTaxBps, invoiceBrandName, createdAt, updatedAt)
           VALUES (?, ?, ?, ?, ?, ?, 0, ?, ?, ?)`, [
                    householdId,
                    input.householdName,
                    input.booksCurrency,
                    input.booksCurrency,
                    input.displayCurrency,
                    input.entryCurrency,
                    input.invoiceBrandName,
                    stamp,
                    stamp,
                ]);
                await db.run(`INSERT INTO Member (id, householdId, userId, role, displayName, createdAt, updatedAt) VALUES (?, ?, ?, 'OWNER', ?, ?, ?)`, [memberId, householdId, userId, input.name, stamp, stamp]);
                for (const category of starterCategories()) {
                    await db.run(`INSERT INTO Category (id, householdId, name, kind, requiresBusiness, excludeFromSpending, createdAt, updatedAt)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?)`, [
                        id(),
                        householdId,
                        category.name,
                        category.kind,
                        category.requiresBusiness ? 1 : 0,
                        category.excludeFromSpending ? 1 : 0,
                        stamp,
                        stamp,
                    ]);
                }
                for (const row of DEFAULT_BILLABLE) {
                    await db.run(`INSERT INTO BillableCategory (id, householdId, name, defaultPrice, createdAt, updatedAt) VALUES (?, ?, ?, ?, ?, ?)`, [id(), householdId, row.name, row.defaultPrice, stamp, stamp]);
                }
                await db.run(`INSERT INTO MoneyPlace (id, householdId, memberId, name, kind, note, openingBalance, createdAt, updatedAt)
           VALUES (?, ?, ?, ?, 'OWN', '', 0, ?, ?)`, [id(), householdId, memberId, input.name, stamp, stamp]);
            });
            const snapshot = await readSnapshot(db);
            if (!snapshot)
                throw new Error("The household was not saved.");
            return snapshot;
        },
        readSnapshot() {
            return readSnapshot(db);
        },
        async findAccountByEmail(email) {
            const rows = await db.all(`SELECT User.id as userId, User.email as email, Account.password as passwordHash
         FROM User JOIN Account ON Account.userId = User.id
         WHERE User.email = ? AND Account.providerId = 'credential'
         LIMIT 1`, [email]);
            const row = rows[0];
            if (!row?.passwordHash)
                return null;
            return { userId: row.userId, email: row.email, passwordHash: row.passwordHash };
        },
        async createSession(userId) {
            const stamp = now();
            const token = crypto.randomUUID();
            const expiresAt = new Date(Date.now() + 365 * 24 * 60 * 60 * 1000).toISOString();
            await db.run(`INSERT INTO Session (id, expiresAt, token, createdAt, updatedAt, userId) VALUES (?, ?, ?, ?, ?, ?)`, [id(), expiresAt, token, stamp, stamp, userId]);
            return { token, userId, expiresAt };
        },
        async readSession(token) {
            const rows = await db.all("SELECT token, userId, expiresAt FROM Session WHERE token = ? LIMIT 1", [token]);
            return rows[0] ?? null;
        },
        async deleteSession(token) {
            await db.run("DELETE FROM Session WHERE token = ?", [token]);
        },
    };
}

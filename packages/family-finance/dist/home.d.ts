/** Read-only home screen shared by the website and the phone. Amounts are minor units. */
export type HomeView = {
    monthLabel: string;
    currency: string;
    householdName: string;
    cash: number;
    places: Array<{
        id: string;
        name: string;
        balance: number;
        yours: boolean;
    }>;
    safe: number;
    safeNote: string;
    safeRows: Array<{
        label: string;
        amount: number;
        subtract: boolean;
    }>;
    owed: number;
    position: number;
    settle: Array<{
        id: string;
        label: string;
        detail: string;
        amount: number | null;
    }>;
    invoices: Array<{
        id: string;
        customer: string;
        number: string;
        dueDate: string;
        overdue: boolean;
        remainder: number;
    }>;
    activity: Array<{
        id: string;
        label: string;
        detail: string;
        amount: number;
        positive: boolean;
    }>;
    comingUp: Array<{
        id: string;
        label: string;
        when: string;
        amount: number;
    }>;
    forecast: {
        name: string;
        sentence: string;
    } | null;
    debts: Array<{
        id: string;
        person: string;
        borrowed: number;
        left: number;
    }>;
    /** Present when the connector already knows spending labels. */
    categories?: Array<{
        id: string;
        name: string;
    }>;
};
export declare function formatMoney(amount: number, currency: string): string;

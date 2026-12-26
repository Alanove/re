/** Payslip lines waiting to be marked received. Amounts are minor units in salaryCurrency. */
export type PayslipPrompt = {
    templateId: string;
    month: string;
    salaryCurrency: string;
    /** Basis points, used to preview the company match. */
    srspBps?: number;
    companyBps?: number;
    /** Books-currency rate for one unit of salary currency. Null when the rate is missing. */
    fxRate?: string | null;
    lines: Array<{
        section: string;
        code: string;
        label: string;
        amount: number;
        startMonth?: string | null;
        endMonth?: string | null;
        active?: boolean;
    }>;
};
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
        payslip?: PayslipPrompt;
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
    /** Expense rows for category-by-month and category-by-year reports. */
    spending?: Array<{
        amount: number;
        date: string;
        categoryId: string;
        categoryName: string;
        excludeFromSpending?: boolean;
        isCardPayoff?: boolean;
    }>;
    /** Income rows for kind-by-month and kind-by-year reports. */
    income?: Array<{
        amount: number;
        date: string;
        kind: string;
    }>;
};
export declare function formatMoney(amount: number, currency: string): string;

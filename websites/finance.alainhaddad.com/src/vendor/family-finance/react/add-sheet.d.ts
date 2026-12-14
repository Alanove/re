export type AddSheetProps = {
    open: boolean;
    onClose: () => void;
    onSubmit: (action: string, fields: string) => void | Promise<void | {
        ok: boolean;
        error?: string;
    }>;
    currency: string;
    places: Array<{
        id: string;
        name: string;
    }>;
    categories: Array<{
        id: string;
        name: string;
    }>;
    debts: Array<{
        id: string;
        person: string;
    }>;
    canIncome: boolean;
    canDebt: boolean;
};
export declare function AddSheet({ open, onClose, onSubmit, currency, places, categories, debts, canIncome, canDebt, }: AddSheetProps): import("react").JSX.Element | null;

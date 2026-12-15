import { type PayslipPrompt } from "../home.js";
import type { BooksActionResult } from "../connectors.js";
export declare function MarkPayslipSheet({ open, prompt, settleId, onClose, onSubmit, }: {
    open: boolean;
    prompt: PayslipPrompt | null;
    settleId: string;
    onClose: () => void;
    onSubmit: (payload: string) => Promise<BooksActionResult>;
}): import("react").JSX.Element | null;

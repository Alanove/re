import type { BooksWithActions } from "../connectors.js";
import { type Role } from "../roles.js";
export declare function FinanceWorkspace({ books, role, displayName, onAdd, onLock, }: {
    books: BooksWithActions;
    role?: Role;
    displayName?: string;
    onAdd?: () => void;
    onLock?: () => void;
}): import("react").JSX.Element;

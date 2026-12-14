import type { HouseholdSnapshot } from "../types.js";
export declare function AccountGate({ pending, error, onSignUp, onLogin, onLocal, onScan, }: {
    pending: boolean;
    error: string | null;
    onSignUp: (form: FormData) => void;
    onLogin: (form: FormData) => void;
    onLocal: () => void;
    onScan: () => void;
}): import("react").JSX.Element;
export declare function OpenChoice({ onLocal, onScan, }: {
    onLocal: () => void;
    onScan: () => void;
}): import("react").JSX.Element;
export declare function SetupForm({ pending, error, onSubmit, }: {
    pending: boolean;
    error: string | null;
    onSubmit: (form: FormData) => void;
}): import("react").JSX.Element;
export declare function UnlockForm({ pending, error, onSubmit, }: {
    pending: boolean;
    error: string | null;
    onSubmit: (form: FormData) => void;
}): import("react").JSX.Element;
export declare function HouseholdHome({ snapshot, sourceLabel, onLock, }: {
    snapshot: HouseholdSnapshot;
    sourceLabel: string;
    onLock?: () => void;
}): import("react").JSX.Element;
export declare function ScanForm({ pending, error, onSubmit, onScan, }: {
    pending: boolean;
    error: string | null;
    onSubmit: (raw: string) => void;
    onScan?: () => void;
}): import("react").JSX.Element;
export declare function ConnectAppPanel({ payload, qrSvg, expiresLabel, devices, revokeAction, }: {
    payload: string;
    qrSvg: string;
    expiresLabel: string;
    devices: Array<{
        id: string;
        label: string;
        createdAt: string;
    }>;
    revokeAction?: (formData: FormData) => void;
}): import("react").JSX.Element;

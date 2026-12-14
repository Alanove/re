import { type ReactNode } from "react";
import type { Role } from "../roles.js";
export type ShellProfile = {
    displayName: string;
    role: string;
    householdName: string;
};
export declare function AppShell({ route, onNavigate, onAdd, onLock, role, userProfile, children, }: {
    route: string;
    onNavigate: (route: string) => void;
    onAdd: () => void;
    onLock?: () => void;
    role: Role;
    userProfile: ShellProfile;
    children: ReactNode;
}): import("react").JSX.Element;

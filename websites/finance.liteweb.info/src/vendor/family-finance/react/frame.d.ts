import { type ReactNode } from "react";
/** Keeps the focused field and the bottom buttons above the keyboard and the system navigation bar. */
export declare function AppFrame({ children }: {
    children: ReactNode;
}): import("react").JSX.Element;
/** Called by the installed app after the native safe-area plugin reports insets. */
export declare function setNativeSafeArea(insets: {
    top: number;
    right: number;
    bottom: number;
    left: number;
}, platform: string): void;

export type ThemePreference = "light" | "dark" | "system";
export declare const THEME_STORAGE_KEY = "ff-theme";
export declare function resolveTheme(preference: ThemePreference): "light" | "dark";
export declare function applyTheme(preference: ThemePreference): void;
export declare function readThemePreference(): ThemePreference;
export declare function storeThemePreference(preference: ThemePreference): void;
/** Inline script: apply stored preference before first paint. */
export declare const themeInitScript: string;

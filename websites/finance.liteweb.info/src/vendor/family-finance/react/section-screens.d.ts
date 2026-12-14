import { type HomeView } from "../home.js";
export type ScreenHandlers = {
    home: HomeView;
    route?: string;
    onNavigate: (route: string) => void;
    onAction: (action: string, id?: string) => void;
};
export declare function ActivityScreen({ home, route, onNavigate, onAction }: ScreenHandlers): import("react").JSX.Element;
export declare function BillsScreen({ home, onNavigate, onAction }: ScreenHandlers): import("react").JSX.Element;
export declare function LoansScreen({ home, onNavigate, onAction }: ScreenHandlers): import("react").JSX.Element;
export declare function DebtsScreen({ home, onNavigate, onAction }: ScreenHandlers): import("react").JSX.Element;
export declare function CardsScreen({ home, onNavigate, onAction }: ScreenHandlers): import("react").JSX.Element;
export declare function ForecastsScreen({ home, onNavigate, onAction }: ScreenHandlers): import("react").JSX.Element;
export declare function BusinessesScreen({ onNavigate, onAction }: ScreenHandlers): import("react").JSX.Element;
export declare function CategoriesScreen({ onNavigate, onAction }: ScreenHandlers): import("react").JSX.Element;
export declare function MoneyScreen({ home, route, onNavigate, onAction }: ScreenHandlers): import("react").JSX.Element;
export declare function InvoicesScreen({ home, onNavigate, onAction }: ScreenHandlers): import("react").JSX.Element;
export declare function RenewalsScreen({ home, onNavigate, onAction }: ScreenHandlers): import("react").JSX.Element;
export declare function CustomersScreen({ home, onNavigate, onAction }: ScreenHandlers): import("react").JSX.Element;
export declare function SettledScreen({ onNavigate, onAction }: ScreenHandlers): import("react").JSX.Element;
export declare function PricesScreen({ onNavigate, onAction }: ScreenHandlers): import("react").JSX.Element;
export declare function ReportsScreen({ home, route, onNavigate, onAction }: ScreenHandlers): import("react").JSX.Element;
export declare function SettingsScreen({ home, route, onNavigate, onAction, displayName, }: ScreenHandlers & {
    displayName?: string;
}): import("react").JSX.Element;

import { type HomeView } from "../home.js";
export declare function HomeScreen({ home, onNavigate, onAction, }: {
    home: HomeView;
    onNavigate: (route: string) => void;
    onAction: (action: string, id?: string) => void;
}): import("react").JSX.Element;

import { Request, Response } from 'express';
declare const DASHBOARD_RANGES: readonly ["7", "30", "90", "this-week", "last-week", "this-month", "last-month", "this-year", "last-year"];
export type DashboardRangeKey = (typeof DASHBOARD_RANGES)[number];
export declare function resolveDashboardRange(value: unknown, now?: Date): {
    key: DashboardRangeKey;
    start: Date;
    end: Date;
};
export declare class DashboardController {
    static dashboardEcommerce(req: Request, res: Response): Promise<void>;
    static saveBrainsSchedule(req: Request, res: Response): Promise<void>;
    static runBrainsSync(req: Request, res: Response): Promise<void>;
    static downloadBrainsLog(req: Request, res: Response): Promise<void>;
    static dashboardLogs(req: Request, res: Response): Promise<void>;
    static dashboardCms(req: Request, res: Response): Promise<void>;
    static dashboardData(req: Request, res: Response): Promise<void>;
}
export {};
//# sourceMappingURL=dashboardController.d.ts.map
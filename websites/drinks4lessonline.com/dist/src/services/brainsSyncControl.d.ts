export declare const BRAINS_LOG_DIR: string;
export declare const BRAINS_LOCK_PATH: string;
export declare const BRAINS_STATUS_PATH: string;
export declare const BRAINS_LOG_PATH: string;
export interface BrainsSchedule {
    enabled: boolean;
    hour: number;
}
export interface BrainsStatusFile {
    finishedAt: string;
    ok: boolean;
    updated: number;
    message: string;
}
export declare function beirutParts(date?: Date): {
    hour: number;
    day: string;
};
export declare function brainsLockHeld(): boolean;
export declare function acquireBrainsLock(): boolean;
export declare function releaseBrainsLock(): void;
export declare function readBrainsSchedule(): Promise<BrainsSchedule>;
export declare function saveBrainsSchedule(schedule: BrainsSchedule): Promise<void>;
export declare function readBrainsStatus(): BrainsStatusFile | null;
export declare function writeBrainsStatus(status: BrainsStatusFile): void;
export declare function readBrainsLogTail(maxBytes?: number): string;
export declare function readBrainsLogLines(maxLines?: number): string;
export declare function alreadyRanToday(status: BrainsStatusFile | null, day: string): boolean;
//# sourceMappingURL=brainsSyncControl.d.ts.map
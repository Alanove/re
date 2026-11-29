export type VolumeTierType = 'percent' | 'amount';
export interface VolumeTier {
    from: number;
    to: number | null;
    type: VolumeTierType;
    value: number;
}
export declare function parseTiers(raw: unknown): VolumeTier[];
export declare function unitPriceAfterDiscount(listPrice: number, qty: number, tiers: VolumeTier[]): {
    listPrice: number;
    unitPrice: number;
    unitDiscount: number;
    discountPercent: number;
};
export declare function hasVolumeTiers(raw: unknown): boolean;
//# sourceMappingURL=volumeDiscountService.d.ts.map
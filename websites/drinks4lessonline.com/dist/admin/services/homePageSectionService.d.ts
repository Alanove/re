import { z } from 'zod';
export declare const MOSAIC_SLUGS: readonly ["cigarettes", "cigars", "shisha", "spirits", "wines", "gifts"];
export declare const SECTION_TYPES: readonly ["slider", "products", "mosaic", "testimonials", "blog"];
export type SectionType = (typeof SECTION_TYPES)[number];
export type ProductSource = 'featured' | 'newest' | 'on_sale' | 'category';
export declare const DEFAULT_QUOTES: {
    quote: string;
    name: string;
}[];
export declare const productsConfigSchema: z.ZodEffects<z.ZodObject<{
    eyebrow: z.ZodDefault<z.ZodString>;
    title: z.ZodString;
    buttonLabel: z.ZodDefault<z.ZodString>;
    buttonLink: z.ZodDefault<z.ZodEffects<z.ZodString, string, string>>;
    source: z.ZodEnum<["featured", "newest", "on_sale", "category"]>;
    categoryId: z.ZodOptional<z.ZodUnion<[z.ZodNull, z.ZodNumber]>>;
    limit: z.ZodDefault<z.ZodNumber>;
}, "strip", z.ZodTypeAny, {
    title: string;
    limit: number;
    eyebrow: string;
    buttonLabel: string;
    buttonLink: string;
    source: "category" | "featured" | "newest" | "on_sale";
    categoryId?: number | null | undefined;
}, {
    title: string;
    source: "category" | "featured" | "newest" | "on_sale";
    limit?: number | undefined;
    eyebrow?: string | undefined;
    buttonLabel?: string | undefined;
    buttonLink?: string | undefined;
    categoryId?: number | null | undefined;
}>, {
    title: string;
    limit: number;
    eyebrow: string;
    buttonLabel: string;
    buttonLink: string;
    source: "category" | "featured" | "newest" | "on_sale";
    categoryId?: number | null | undefined;
}, {
    title: string;
    source: "category" | "featured" | "newest" | "on_sale";
    limit?: number | undefined;
    eyebrow?: string | undefined;
    buttonLabel?: string | undefined;
    buttonLink?: string | undefined;
    categoryId?: number | null | undefined;
}>;
export declare const mosaicConfigSchema: z.ZodEffects<z.ZodObject<{
    tiles: z.ZodArray<z.ZodObject<{
        slug: z.ZodEnum<["cigarettes", "cigars", "shisha", "spirits", "wines", "gifts"]>;
        label: z.ZodString;
    }, "strip", z.ZodTypeAny, {
        slug: "cigarettes" | "cigars" | "shisha" | "spirits" | "wines" | "gifts";
        label: string;
    }, {
        slug: "cigarettes" | "cigars" | "shisha" | "spirits" | "wines" | "gifts";
        label: string;
    }>, "many">;
}, "strip", z.ZodTypeAny, {
    tiles: {
        slug: "cigarettes" | "cigars" | "shisha" | "spirits" | "wines" | "gifts";
        label: string;
    }[];
}, {
    tiles: {
        slug: "cigarettes" | "cigars" | "shisha" | "spirits" | "wines" | "gifts";
        label: string;
    }[];
}>, {
    tiles: {
        slug: "cigarettes" | "cigars" | "shisha" | "spirits" | "wines" | "gifts";
        label: string;
    }[];
}, {
    tiles: {
        slug: "cigarettes" | "cigars" | "shisha" | "spirits" | "wines" | "gifts";
        label: string;
    }[];
}>;
export declare const testimonialsConfigSchema: z.ZodObject<{
    quotes: z.ZodArray<z.ZodObject<{
        quote: z.ZodString;
        name: z.ZodString;
    }, "strip", z.ZodTypeAny, {
        name: string;
        quote: string;
    }, {
        name: string;
        quote: string;
    }>, "many">;
}, "strip", z.ZodTypeAny, {
    quotes: {
        name: string;
        quote: string;
    }[];
}, {
    quotes: {
        name: string;
        quote: string;
    }[];
}>;
export declare const blogConfigSchema: z.ZodObject<{
    limit: z.ZodDefault<z.ZodNumber>;
    continueLabel: z.ZodDefault<z.ZodString>;
}, "strip", z.ZodTypeAny, {
    limit: number;
    continueLabel: string;
}, {
    limit?: number | undefined;
    continueLabel?: string | undefined;
}>;
export declare const salePageSchema: z.ZodObject<{
    saleTitle: z.ZodDefault<z.ZodString>;
    saleMetaTitle: z.ZodDefault<z.ZodString>;
    saleMetaDescription: z.ZodDefault<z.ZodString>;
}, "strip", z.ZodTypeAny, {
    saleTitle: string;
    saleMetaTitle: string;
    saleMetaDescription: string;
}, {
    saleTitle?: string | undefined;
    saleMetaTitle?: string | undefined;
    saleMetaDescription?: string | undefined;
}>;
export interface HomeSection {
    id: number;
    type: SectionType;
    sortOrder: number;
    isEnabled: boolean;
    config: Record<string, unknown>;
}
export declare function defaultConfig(type: SectionType): Record<string, unknown>;
export declare function sectionLabel(section: Pick<HomeSection, 'type' | 'config'>): string;
export declare class HomePageSectionService {
    private static instance;
    private storefrontCache;
    private readonly STOREFRONT_CACHE_TTL_MS;
    static getInstance(): HomePageSectionService;
    invalidateStorefrontCache(): void;
    ensureTable(): Promise<void>;
    list(): Promise<HomeSection[]>;
    getById(id: number): Promise<HomeSection | null>;
    add(type: SectionType): Promise<number>;
    save(id: number, config: object, isEnabled: boolean): Promise<void>;
    setEnabled(id: number, isEnabled: boolean): Promise<void>;
    remove(id: number): Promise<void>;
    reorder(ids: number[]): Promise<void>;
    resolveForStorefront(): Promise<any[]>;
    private loadProducts;
}
//# sourceMappingURL=homePageSectionService.d.ts.map
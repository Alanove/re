import { z } from 'zod';
export declare const CAPTCHA_SCOPES: readonly ["admin-login", "customer-login", "customer-register", "customer-forgot-password", "contact", "newsletter", "product-review"];
export type CaptchaScope = (typeof CAPTCHA_SCOPES)[number];
export declare const captchaChallengeQuerySchema: z.ZodObject<{
    scope: z.ZodEnum<["admin-login", "customer-login", "customer-register", "customer-forgot-password", "contact", "newsletter", "product-review"]>;
}, "strip", z.ZodTypeAny, {
    scope: "admin-login" | "customer-login" | "customer-register" | "customer-forgot-password" | "contact" | "newsletter" | "product-review";
}, {
    scope: "admin-login" | "customer-login" | "customer-register" | "customer-forgot-password" | "contact" | "newsletter" | "product-review";
}>;
//# sourceMappingURL=captchaSchemas.d.ts.map
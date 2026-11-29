"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.captchaChallengeQuerySchema = exports.CAPTCHA_SCOPES = void 0;
const zod_1 = require("zod");
exports.CAPTCHA_SCOPES = [
    'admin-login',
    'customer-login',
    'customer-register',
    'customer-forgot-password',
    'contact',
    'newsletter',
    'product-review'
];
exports.captchaChallengeQuerySchema = zod_1.z.object({
    scope: zod_1.z.enum(exports.CAPTCHA_SCOPES)
});
//# sourceMappingURL=captchaSchemas.js.map
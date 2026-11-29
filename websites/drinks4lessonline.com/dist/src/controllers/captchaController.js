"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.CaptchaController = void 0;
const captchaSchemas_1 = require("../schemas/captchaSchemas");
const captchaService_1 = require("../services/captchaService");
class CaptchaController {
    static challenge(req, res) {
        const parsed = captchaSchemas_1.captchaChallengeQuerySchema.safeParse(req.query);
        if (!parsed.success) {
            res.status(400).json({ error: 'Unknown form.' });
            return;
        }
        res.set('Cache-Control', 'no-store');
        res.json(captchaService_1.captchaService.challenge(parsed.data.scope));
    }
}
exports.CaptchaController = CaptchaController;
//# sourceMappingURL=captchaController.js.map
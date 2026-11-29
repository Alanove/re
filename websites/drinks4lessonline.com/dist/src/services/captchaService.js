"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.captchaService = exports.CaptchaService = exports.CAPTCHA_FAILED_MESSAGE = void 0;
const env_config_1 = require("../config/env.config");
const captcha_1 = require("../vendor/captcha/captcha");
exports.CAPTCHA_FAILED_MESSAGE = 'The spam check did not complete. Please wait a moment and send the form again.';
class CaptchaService {
    constructor() {
        this.replayStore = new captcha_1.MemoryReplayStore();
    }
    challenge(scope) {
        return (0, captcha_1.createChallenge)({
            secret: env_config_1.envConfig.captchaSecret,
            scope,
            maxNumber: env_config_1.envConfig.captchaDifficulty
        });
    }
    isValid(token, scope, ip) {
        const result = (0, captcha_1.verifyCaptcha)(token, {
            secret: env_config_1.envConfig.captchaSecret,
            scope,
            replayStore: this.replayStore
        });
        if (!result.ok) {
            console.warn('Captcha rejected', { scope, reason: result.reason, ip });
            return false;
        }
        return true;
    }
}
exports.CaptchaService = CaptchaService;
exports.captchaService = new CaptchaService();
//# sourceMappingURL=captchaService.js.map
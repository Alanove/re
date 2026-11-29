import type { CaptchaScope } from '../schemas/captchaSchemas';
import { type CaptchaChallenge } from '../vendor/captcha/captcha';
export declare const CAPTCHA_FAILED_MESSAGE = "The spam check did not complete. Please wait a moment and send the form again.";
export declare class CaptchaService {
    private readonly replayStore;
    challenge(scope: CaptchaScope): CaptchaChallenge;
    isValid(token: string, scope: CaptchaScope, ip: string): boolean;
}
export declare const captchaService: CaptchaService;
//# sourceMappingURL=captchaService.d.ts.map
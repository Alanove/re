import { envConfig } from '../config/env.config';
import type { CaptchaScope } from '../schemas/captchaSchemas';
import { createChallenge, MemoryReplayStore, verifyCaptcha, type CaptchaChallenge } from '../vendor/captcha/captcha';

export const CAPTCHA_FAILED_MESSAGE = 'The spam check did not complete. Please wait a moment and send the form again.';

export class CaptchaService {
  private readonly replayStore = new MemoryReplayStore();

  public challenge(scope: CaptchaScope): CaptchaChallenge {
    return createChallenge({
      secret: envConfig.captchaSecret,
      scope,
      maxNumber: envConfig.captchaDifficulty
    });
  }

  public isValid(token: string, scope: CaptchaScope, ip: string): boolean {
    const result = verifyCaptcha(token, {
      secret: envConfig.captchaSecret,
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

export const captchaService = new CaptchaService();

import type { Request, Response } from 'express';
import { captchaChallengeQuerySchema } from '../schemas/captchaSchemas';
import { captchaService } from '../services/captchaService';

export class CaptchaController {
  public static challenge(req: Request, res: Response): void {
    const parsed = captchaChallengeQuerySchema.safeParse(req.query);
    if (!parsed.success) {
      res.status(400).json({ error: 'Unknown form.' });
      return;
    }
    res.set('Cache-Control', 'no-store');
    res.json(captchaService.challenge(parsed.data.scope));
  }
}

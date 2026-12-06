import type { Request, Response } from 'express';
import { isCaptchaScope } from '../schemas/captchaSchemas';
import { captchaService } from '../services/captchaService';

export class CaptchaController {
  public static challenge(req: Request, res: Response): void {
    const scope = req.query.scope;
    if (!isCaptchaScope(scope)) {
      res.status(400).json({ error: 'Unknown form.' });
      return;
    }
    res.set('Cache-Control', 'no-store');
    res.json(captchaService.challenge(scope));
  }
}

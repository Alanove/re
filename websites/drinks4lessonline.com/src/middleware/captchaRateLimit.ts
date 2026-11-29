import { NextFunction, Request, Response } from 'express';

const hits = new Map<string, { count: number; reset: number }>();

/** 30 challenge requests per minute per IP. */
export function captchaChallengeRateLimit(req: Request, res: Response, next: NextFunction): void {
  const now = Date.now();
  const ip = req.ip || 'unknown';
  const entry = hits.get(ip);
  if (!entry || entry.reset < now) {
    hits.set(ip, { count: 1, reset: now + 60_000 });
    next();
    return;
  }
  entry.count += 1;
  if (entry.count > 30) {
    res.status(429).json({ error: 'Too many verification requests. Please wait a minute and try again.' });
    return;
  }
  next();
}

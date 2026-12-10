import { Router } from 'express';
import { CaptchaController } from '../controllers/captchaController.js';
import { PublicController } from '../controllers/publicController.js';
import { asyncHandler } from '../middleware/asyncHandler.js';
import { verifySameOrigin } from '../middleware/csrf.js';
import { legacyRedirects } from '../middleware/redirects.js';
import { captchaChallengeRateLimit, contactRateLimit, wwaApiRateLimit } from '../middleware/security.js';
import { WwaController } from '../controllers/wwaController.js';
import { siteLocals } from '../middleware/siteLocals.js';

export function createPublicRouter(): Router {
  const router = Router();

  router.get('/robots.txt', PublicController.robots);
  router.get('/sitemap.xml', asyncHandler(PublicController.sitemap));
  router.get('/captcha/challenge', captchaChallengeRateLimit, CaptchaController.challenge);

  router.get('/api/schedule/origins', wwaApiRateLimit, asyncHandler(WwaController.scheduleOrigins));
  router.get('/api/schedule/destinations', wwaApiRateLimit, asyncHandler(WwaController.scheduleDestinations));
  router.get('/api/schedule/ports', wwaApiRateLimit, asyncHandler(WwaController.schedulePorts));
  router.post('/api/schedule/search', wwaApiRateLimit, asyncHandler(WwaController.scheduleSearch));
  router.post('/api/schedule/export-xlsx', wwaApiRateLimit, asyncHandler(WwaController.scheduleExport));
  router.post('/api/tracking/search', wwaApiRateLimit, asyncHandler(WwaController.trackingSearch));
  router.post('/api/tracking/details', wwaApiRateLimit, asyncHandler(WwaController.trackingDetails));
  router.post('/api/tracking/events', wwaApiRateLimit, asyncHandler(WwaController.trackingEvents));

  router.use(legacyRedirects);
  router.use(siteLocals);

  router.get('/', asyncHandler(PublicController.home));
  router.post('/contact', verifySameOrigin, contactRateLimit, asyncHandler(PublicController.submitContact));

  router.get('/{*path}', asyncHandler(PublicController.page));

  return router;
}
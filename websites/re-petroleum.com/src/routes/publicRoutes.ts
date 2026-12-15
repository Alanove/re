import { Router } from 'express';
import { CaptchaController } from '../controllers/captchaController.js';
import { PublicController } from '../controllers/publicController.js';
import { asyncHandler } from '../middleware/asyncHandler.js';
import { verifySameOrigin } from '../middleware/csrf.js';
import { captchaChallengeRateLimit, contactRateLimit, jobApplyRateLimit } from '../middleware/security.js';
import { siteLocals } from '../middleware/siteLocals.js';
import { uploadCv } from '../middleware/upload.js';

export function createPublicRouter(): Router {
  const router = Router();

  router.get('/robots.txt', PublicController.robots);
  router.get('/sitemap.xml', asyncHandler(PublicController.sitemap));
  router.get('/captcha/challenge', captchaChallengeRateLimit, CaptchaController.challenge);

  router.use(siteLocals);

  router.get('/', asyncHandler(PublicController.home));
  router.post('/contact', verifySameOrigin, contactRateLimit, asyncHandler(PublicController.submitContact));
  router.post(
    '/job-oportunities/apply',
    verifySameOrigin,
    jobApplyRateLimit,
    uploadCv('cv'),
    asyncHandler(PublicController.submitJobApplication)
  );
  router.get('/{*path}', asyncHandler(PublicController.page));

  return router;
}

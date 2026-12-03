import { Router } from 'express';
import { CatalogController } from '../controllers/catalogController.js';
import { CaptchaController } from '../controllers/captchaController.js';
import { PublicController } from '../controllers/publicController.js';
import { asyncHandler } from '../middleware/asyncHandler.js';
import { verifySameOrigin } from '../middleware/csrf.js';
import { legacyRedirects } from '../middleware/redirects.js';
import { captchaChallengeRateLimit, contactRateLimit } from '../middleware/security.js';
import { siteLocals } from '../middleware/siteLocals.js';
import { PRODUCTS_BASE } from '../services/catalogService.js';

export function createPublicRouter(): Router {
  const router = Router();

  router.get('/robots.txt', PublicController.robots);
  router.get('/sitemap.xml', asyncHandler(PublicController.sitemap));
  router.get('/captcha/challenge', captchaChallengeRateLimit, CaptchaController.challenge);

  router.use(legacyRedirects);
  router.use(siteLocals);

  router.get('/', asyncHandler(PublicController.home));
  router.post('/contact', verifySameOrigin, contactRateLimit, asyncHandler(PublicController.submitContact));
  router.post('/quote', verifySameOrigin, contactRateLimit, asyncHandler(PublicController.submitQuote));

  router.get(PRODUCTS_BASE, asyncHandler(CatalogController.index));
  router.get(`${PRODUCTS_BASE}/:category`, asyncHandler(CatalogController.category));
  router.get(`${PRODUCTS_BASE}/:category/:product`, asyncHandler(CatalogController.product));

  router.get('/{*path}', asyncHandler(PublicController.page));

  return router;
}

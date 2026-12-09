import path from 'node:path';
import express, { Router } from 'express';
import { PATHS } from '../config/paths.js';
import { CaptchaController } from '../controllers/captchaController.js';
import { PublicController } from '../controllers/publicController.js';
import { asyncHandler } from '../middleware/asyncHandler.js';
import { verifySameOrigin } from '../middleware/csrf.js';
import { htmlExtensionRedirect, legacyRedirects } from '../middleware/redirects.js';
import { captchaChallengeRateLimit, contactRateLimit } from '../middleware/security.js';
import { siteLocals } from '../middleware/siteLocals.js';

export function createPublicRouter(): Router {
  const router = Router();
  const staticOpts = { maxAge: '7d', index: false };

  router.get('/api/config', PublicController.config);
  router.get('/captcha/challenge', captchaChallengeRateLimit, CaptchaController.challenge);

  router.post('/api/contact', verifySameOrigin, contactRateLimit, asyncHandler(PublicController.submitContact));
  router.post('/api/project', verifySameOrigin, contactRateLimit, asyncHandler(PublicController.submitProject));

  router.use('/css', express.static(path.join(PATHS.html, 'css'), staticOpts));
  router.use('/js', express.static(path.join(PATHS.html, 'js'), staticOpts));
  router.use('/images', express.static(path.join(PATHS.html, 'images'), staticOpts));
  router.use('/uploads', express.static(PATHS.uploads, staticOpts));
  router.use('/proposals', express.static(path.join(PATHS.html, 'proposals'), staticOpts));
  router.get('/favicon.ico', (_req, res) => {
    res.sendFile(path.join(PATHS.html, 'favicon.ico'));
  });

  router.get('/robots.txt', PublicController.robots);
  router.get('/sitemap.xml', asyncHandler(PublicController.sitemap));

  router.use(legacyRedirects);
  router.use(htmlExtensionRedirect);
  router.use(siteLocals);

  router.get('/', asyncHandler(PublicController.home));
  router.get('/ar', asyncHandler(PublicController.home));
  router.get('/ar/', asyncHandler(PublicController.home));

  router.get('/blog', asyncHandler(PublicController.blogIndex));
  router.get('/ar/blog', asyncHandler(PublicController.blogIndex));
  router.get('/blog/:slug', asyncHandler(PublicController.blogPost));
  router.get('/ar/blog/:slug', asyncHandler(PublicController.blogPost));

  router.get('/portfolio', asyncHandler(PublicController.portfolio));
  router.get('/ar/portfolio', asyncHandler(PublicController.portfolio));

  router.get('/{*path}', asyncHandler(PublicController.page));

  return router;
}

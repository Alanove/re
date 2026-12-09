import { Router } from 'express';
import { devLoginCredentials } from '../config/env.js';
import { AuthController } from '../controllers/admin/authController.js';
import { BlogAdminController } from '../controllers/admin/blogAdminController.js';
import { DashboardController } from '../controllers/admin/dashboardController.js';
import { HomeAdminController } from '../controllers/admin/homeAdminController.js';
import { InquiriesAdminController } from '../controllers/admin/inquiriesAdminController.js';
import { MediaApiController } from '../controllers/admin/mediaApiController.js';
import { MenusAdminController } from '../controllers/admin/menusAdminController.js';
import { PagesAdminController } from '../controllers/admin/pagesAdminController.js';
import { PortfolioAdminController } from '../controllers/admin/portfolioAdminController.js';
import { SettingsAdminController } from '../controllers/admin/settingsAdminController.js';
import { UsersAdminController } from '../controllers/admin/usersAdminController.js';
import { adminLocals } from '../middleware/adminLocals.js';
import { asyncHandler } from '../middleware/asyncHandler.js';
import { requireAdmin, requireAuth } from '../middleware/auth.js';
import { ensureCsrfToken, verifyCsrf, verifySameOrigin } from '../middleware/csrf.js';
import { uploadAnyImages, uploadBranding, uploadFields, uploadMediaFields } from '../middleware/upload.js';
import { adminWriteRateLimit, loginRateLimit } from '../middleware/security.js';

const editorImage = uploadFields([{ name: 'image', maxCount: 1 }]);
const pageMedia = uploadMediaFields([
  { name: 'heroImageFile', maxCount: 1 },
  { name: 'heroVideoFile', maxCount: 1 },
  { name: 'galleryFiles', maxCount: 25 },
  { name: 'image', maxCount: 1 }
]);
const homeMedia = uploadFields([
  { name: 'imageFile', maxCount: 1 },
  { name: 'slides[0][imageFile]', maxCount: 1 }
]);

export function createAdminRouter(): Router {
  const router = Router();

  router.use((_req, res, next) => {
    res.set('Cache-Control', 'no-store');
    res.set('X-Robots-Tag', 'noindex, nofollow');
    next();
  });
  router.use(ensureCsrfToken, verifySameOrigin, verifyCsrf, adminLocals);

  router.get('/', (req, res) => {
    res.redirect(req.currentUser ? '/admin/dashboard' : '/admin/login');
  });
  router.get('/login', AuthController.showLogin);
  router.post('/login', loginRateLimit, asyncHandler(AuthController.login));
  if (devLoginCredentials) {
    router.post('/dev-login', loginRateLimit, asyncHandler(AuthController.devLogin));
  }
  router.post('/logout', asyncHandler(AuthController.logout));

  router.use(requireAuth, adminWriteRateLimit);

  router.get('/dashboard', asyncHandler(DashboardController.show));
  router.get('/dashboard/data', asyncHandler(DashboardController.data));

  router.get('/home', asyncHandler(HomeAdminController.list));
  router.get('/home/:key/edit', asyncHandler(HomeAdminController.editForm));
  router.post('/home/:key/edit', homeMedia, asyncHandler(HomeAdminController.update));

  router.get('/pages', asyncHandler(PagesAdminController.list));
  router.get('/pages/create', asyncHandler(PagesAdminController.createForm));
  router.post('/pages/create', pageMedia, asyncHandler(PagesAdminController.create));
  router.get('/pages/:id/edit', asyncHandler(PagesAdminController.editForm));
  router.post('/pages/:id/edit', pageMedia, asyncHandler(PagesAdminController.update));
  router.delete('/pages/:id', asyncHandler(PagesAdminController.remove));
  router.get('/api/pages/check-slug', asyncHandler(PagesAdminController.checkSlug));

  const blogImage = uploadFields([
    { name: 'heroImageFile', maxCount: 1 },
    { name: 'image', maxCount: 1 }
  ]);
  const portfolioImage = uploadFields([
    { name: 'imageFile', maxCount: 1 },
    { name: 'image', maxCount: 1 }
  ]);

  router.get('/blog', asyncHandler(BlogAdminController.list));
  router.get('/blog/index/edit', asyncHandler(BlogAdminController.indexForm));
  router.post('/blog/index/edit', asyncHandler(BlogAdminController.indexSave));
  router.get('/blog/create', asyncHandler(BlogAdminController.createForm));
  router.post('/blog/create', blogImage, asyncHandler(BlogAdminController.save));
  router.get('/blog/:id/edit', asyncHandler(BlogAdminController.editForm));
  router.post('/blog/:id/edit', blogImage, asyncHandler(BlogAdminController.save));
  router.delete('/blog/:id', asyncHandler(BlogAdminController.remove));

  router.get('/portfolio', asyncHandler(PortfolioAdminController.list));
  router.get('/portfolio/create', asyncHandler(PortfolioAdminController.createForm));
  router.post('/portfolio/create', portfolioImage, asyncHandler(PortfolioAdminController.save));
  router.get('/portfolio/:id/edit', asyncHandler(PortfolioAdminController.editForm));
  router.post('/portfolio/:id/edit', portfolioImage, asyncHandler(PortfolioAdminController.save));
  router.delete('/portfolio/:id', asyncHandler(PortfolioAdminController.remove));

  router.get('/menus', asyncHandler(MenusAdminController.list));
  router.get('/menus/:id/edit', asyncHandler(MenusAdminController.editForm));
  router.post('/menus/:id/edit', asyncHandler(MenusAdminController.update));

  router.get('/inquiries', asyncHandler(InquiriesAdminController.list));
  router.get('/inquiries/:id', asyncHandler(InquiriesAdminController.show));
  router.delete('/inquiries/:id', asyncHandler(InquiriesAdminController.remove));

  router.get('/profile', asyncHandler(UsersAdminController.profileForm));
  router.post('/profile', asyncHandler(UsersAdminController.updateProfile));

  router.get('/users', requireAdmin, asyncHandler(UsersAdminController.list));
  router.get('/users/create', requireAdmin, UsersAdminController.createForm);
  router.post('/users/create', requireAdmin, asyncHandler(UsersAdminController.create));
  router.get('/users/:id/edit', requireAdmin, asyncHandler(UsersAdminController.editForm));
  router.post('/users/:id/edit', requireAdmin, asyncHandler(UsersAdminController.update));
  router.delete('/users/:id', requireAdmin, asyncHandler(UsersAdminController.remove));

  router.get('/site-settings', requireAdmin, asyncHandler(SettingsAdminController.editForm));
  router.post('/site-settings', requireAdmin, uploadBranding, asyncHandler(SettingsAdminController.update));

  router.post('/api/upload-image', editorImage, asyncHandler(MediaApiController.uploadImage));
  router.get('/api/public-images', asyncHandler(MediaApiController.publicImages));
  router.get('/api/page-images', asyncHandler(MediaApiController.pageImages));

  // keep uploadAnyImages available for legacy forms
  void uploadAnyImages;

  return router;
}

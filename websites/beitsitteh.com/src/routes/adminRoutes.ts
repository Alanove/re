import { Router } from 'express';
import { devLoginCredentials } from '../config/env.js';
import { AuthController } from '../controllers/admin/authController.js';
import { DashboardController } from '../controllers/admin/dashboardController.js';
import { HomeAdminController } from '../controllers/admin/homeAdminController.js';
import { InquiriesAdminController } from '../controllers/admin/inquiriesAdminController.js';
import { MediaApiController } from '../controllers/admin/mediaApiController.js';
import { MenusAdminController } from '../controllers/admin/menusAdminController.js';
import { OfficesAdminController } from '../controllers/admin/officesAdminController.js';
import { FoodMenuAdminController } from '../controllers/admin/foodMenuAdminController.js';
import { PagesAdminController } from '../controllers/admin/pagesAdminController.js';
import { SettingsAdminController } from '../controllers/admin/settingsAdminController.js';
import { UsersAdminController } from '../controllers/admin/usersAdminController.js';
import { adminLocals } from '../middleware/adminLocals.js';
import { asyncHandler } from '../middleware/asyncHandler.js';
import { requireAdmin, requireAuth } from '../middleware/auth.js';
import { ensureCsrfToken, verifyCsrf, verifySameOrigin } from '../middleware/csrf.js';
import { adminWriteRateLimit, loginRateLimit } from '../middleware/security.js';
import { uploadBranding, uploadDocument, uploadFields, uploadMediaFields } from '../middleware/upload.js';

const pageUploads = uploadMediaFields([
  { name: 'heroImageFile', maxCount: 1 },
  { name: 'heroVideoFile', maxCount: 1 },
  { name: 'galleryFiles', maxCount: 25 }
]);
const homeSectionFiles = uploadMediaFields([
  { name: 'imageFile', maxCount: 1 },
  ...Array.from({ length: 6 }, (_value, index) => [{ name: `slideImageFile${index}`, maxCount: 1 }]).flat()
]);
const menuImage = uploadFields([{ name: 'imageFile', maxCount: 1 }]);
const editorImage = uploadFields([{ name: 'image', maxCount: 1 }]);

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

  router.get('/pages', asyncHandler(PagesAdminController.list));
  router.get('/pages/create', asyncHandler(PagesAdminController.createForm));
  router.post('/pages/create', pageUploads, asyncHandler(PagesAdminController.create));
  router.get('/pages/:id/edit', asyncHandler(PagesAdminController.editForm));
  router.post('/pages/:id/edit', pageUploads, asyncHandler(PagesAdminController.update));
  router.delete('/pages/:id/hero-image', asyncHandler(PagesAdminController.removeHeroImage));
  router.delete('/pages/:id', asyncHandler(PagesAdminController.remove));
  router.post('/pages/:key/upload-file', uploadDocument('file'), asyncHandler(MediaApiController.uploadFile));

  router.get('/home', asyncHandler(HomeAdminController.list));
  router.get('/home/:key/edit', asyncHandler(HomeAdminController.editForm));
  router.post('/home/:key/edit', homeSectionFiles, asyncHandler(HomeAdminController.update));

  router.get('/menu', asyncHandler(FoodMenuAdminController.list));
  router.get('/menu/categories/create', FoodMenuAdminController.createCategoryForm);
  router.post('/menu/categories/create', menuImage, asyncHandler(FoodMenuAdminController.createCategory));
  router.get('/menu/categories/:id/edit', asyncHandler(FoodMenuAdminController.editCategoryForm));
  router.post('/menu/categories/:id/edit', menuImage, asyncHandler(FoodMenuAdminController.updateCategory));
  router.delete('/menu/categories/:id', asyncHandler(FoodMenuAdminController.removeCategory));
  router.get('/menu/items/create', asyncHandler(FoodMenuAdminController.createItemForm));
  router.post('/menu/items/create', menuImage, asyncHandler(FoodMenuAdminController.createItem));
  router.get('/menu/items/:id/edit', asyncHandler(FoodMenuAdminController.editItemForm));
  router.post('/menu/items/:id/edit', menuImage, asyncHandler(FoodMenuAdminController.updateItem));
  router.delete('/menu/items/:id', asyncHandler(FoodMenuAdminController.removeItem));

  router.get('/menus', asyncHandler(MenusAdminController.list));
  router.post('/menus', asyncHandler(MenusAdminController.create));
  router.get('/menus/:id/edit', asyncHandler(MenusAdminController.editForm));
  router.post('/menus/:id/edit', asyncHandler(MenusAdminController.update));
  router.delete('/menus/:id', asyncHandler(MenusAdminController.remove));

  router.get('/offices', asyncHandler(OfficesAdminController.list));
  router.get('/offices/create', OfficesAdminController.createForm);
  router.post('/offices/create', asyncHandler(OfficesAdminController.create));
  router.get('/offices/:id/edit', asyncHandler(OfficesAdminController.editForm));
  router.post('/offices/:id/edit', asyncHandler(OfficesAdminController.update));
  router.delete('/offices/:id', asyncHandler(OfficesAdminController.remove));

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

  router.get('/api/pages/check-slug', asyncHandler(PagesAdminController.checkSlug));
  router.post('/api/upload-image', editorImage, asyncHandler(MediaApiController.uploadImage));
  router.get('/api/page-images', asyncHandler(MediaApiController.pageImages));
  router.get('/api/public-images', asyncHandler(MediaApiController.publicImages));
  router.post('/api/video/embed', MediaApiController.videoEmbed);

  return router;
}
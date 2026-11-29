/**
 * Routes Module
 *
 * Centralized route definitions for Drinks4Less
 */

import { Express, Request, Response, NextFunction } from 'express';
import pagesService from '../services/pagesService';
import { HomeController } from '../controllers/homeController';
import { NewsController } from '../controllers/newsController';
import { ShopController } from '../controllers/shopController';
import { FacebookProductFeedController } from '../controllers/facebookProductFeedController';
import { SitemapController } from '../controllers/sitemapController';
import { CustomerController } from '../controllers/customerController';
import { AuthController } from '../controllers/authController';
import { PagesService as AdminPagesService } from '../../admin/services/pagesService';
import { SiteSettingsService } from '../../admin/services/siteSettingsService';
import { AdminMenuService } from '../../admin/services/adminMenuService';
import { usersService } from '../../admin/services/usersService';
import { i18nService, SupportedLanguage } from '../../admin/services/i18nService';
import { themeService } from '../../admin/services/themeService';
import { CaptchaController } from '../controllers/captchaController';
import { captchaChallengeRateLimit } from '../middleware/captchaRateLimit';
import adminRoutes from '../../admin/routes/index';

const adminPagesService = AdminPagesService.getInstance();
const siteSettingsService = SiteSettingsService.getInstance();

/**
 * Configure all application routes
 */
export function configureRoutes(app: Express): void {
  // Trailing slash strip (301)
  app.use((req: Request, res: Response, next: NextFunction) => {
    if (req.method === 'GET' && req.path.length > 1 && req.path.endsWith('/')) {
      const query = req.url.includes('?') ? req.url.slice(req.url.indexOf('?')) : '';
      res.redirect(301, req.path.replace(/\/+$/, '') + query);
      return;
    }
    next();
  });

  app.get('/captcha/challenge', captchaChallengeRateLimit, CaptchaController.challenge);

  // Legacy WordPress / WooCommerce 301 redirects
  app.get('/product/:slug', (req, res) => {
    const slug = String(req.params.slug || '').replace(/\/$/, '');
    res.redirect(301, `/shop/product/${encodeURIComponent(slug)}`);
  });
  app.get('/product-category/:slug', (req, res) => {
    const slug = String(req.params.slug || '').replace(/\/$/, '');
    res.redirect(301, `/shop/category/${encodeURIComponent(slug)}`);
  });
  app.get('/product-category/:slug/:child', (req, res) => {
    const child = String(req.params.child || '').replace(/\/$/, '');
    res.redirect(301, `/shop/category/${encodeURIComponent(child)}`);
  });
  app.get('/category/:slug', (req, res) => {
    const slug = String(req.params.slug || '').replace(/\/$/, '');
    res.redirect(301, `/shop/category/${encodeURIComponent(slug)}`);
  });
  app.get('/my-account', (_req, res) => {
    res.redirect(301, '/customer/account');
  });
  app.get('/wishlist-2', (_req, res) => {
    res.redirect(301, '/wishlist');
  });
  app.get('/new-home-decor-from-john-doerson', (_req, res) => {
    res.redirect(301, '/blog/single-malt-vs-blended-whisky');
  });
  app.get('/e-cigarettes-vs-classic-cigarettes', (_req, res) => {
    res.redirect(301, '/blog/e-cigarettes-vs-classic-cigarettes');
  });
  app.get('/role-of-regie-in-regulating-the-lebanese-tobacco-industry', (_req, res) => {
    res.redirect(301, '/blog/role-of-regie-in-regulating-the-lebanese-tobacco-industry');
  });
  app.get('/news', (_req, res) => {
    res.redirect(301, '/blog');
  });
  app.get('/news/:slug', (req, res) => {
    const slug = String(req.params.slug || '').replace(/\/$/, '');
    res.redirect(301, `/blog/${encodeURIComponent(slug)}`);
  });
  app.get('/faq', (_req, res) => {
    res.redirect(301, '/faqs');
  });

  // Global middleware to set user & storefront helpers for views
  app.use(async (req: Request, res: Response, next: NextFunction) => {
    try {
      if (req.session && (req.session as any).user) {
        (res.locals as any).user = (req.session as any).user;
      } else {
        (res.locals as any).user = null;
      }

      if (!(res.locals as any).t) {
        let currentLanguage: SupportedLanguage = 'en';
        if (req.session && (req.session as any).language) {
          currentLanguage = (req.session as any).language;
        }
        (res.locals as any).currentLanguage = currentLanguage;
        (res.locals as any).t = (key: string, params?: Record<string, string | number>) => {
          return i18nService.translate(key, currentLanguage, params);
        };
        (res.locals as any).htmlDir = currentLanguage === 'ar' ? 'rtl' : 'ltr';
        (res.locals as any).htmlLang = currentLanguage;
      }

      // Newsletter flash
      if (req.session && (req.session as any).newsletterSuccess) {
        (res.locals as any).newsletterSuccess = (req.session as any).newsletterSuccess;
        (req.session as any).newsletterSuccess = null;
      } else {
        (res.locals as any).newsletterSuccess = null;
      }
      if (req.session && (req.session as any).newsletterError) {
        (res.locals as any).newsletterError = (req.session as any).newsletterError;
        (req.session as any).newsletterError = null;
      } else {
        (res.locals as any).newsletterError = null;
      }

      (res.locals as any).productAvailable = (product: { track_inventory?: boolean | number; stock_quantity?: number | null }) => {
        if (!product) return false;
        const tracked = Number(product.track_inventory) === 1;
        if (!tracked) return true;
        return Number(product.stock_quantity) > 0;
      };
      (res.locals as any).noindex = String(process.env.APP_URL || '').includes('liteweb.info');

      next();
    } catch (error) {
      console.error('Error in global middleware:', error);
      next();
    }
  });

  // Home route
  app.get('/', HomeController.index);

  // Blog routes (English Drinks4Less Editorial)
  app.get('/blog', NewsController.list);
  app.get('/blog/:slug', NewsController.article);

  // Contact page
  app.get('/contact-us', async (req: Request, res: Response) => {
    try {
      const siteSettings = await siteSettingsService.getAllSettings();
      const successMessage = (req.session as any).contactSuccess;
      const errorMessage = (req.session as any).contactError;
      const formData = (req.session as any).contactForm || {};

      (req.session as any).contactSuccess = null;
      (req.session as any).contactError = null;
      (req.session as any).contactForm = null;

      (res.locals as any).layout = 'layout';
      (res.locals as any).pageTitle = 'Contact Us';
      (res.locals as any).pageDescription = 'Contact Drinks4Less Lebanon — Zouk Mosbeh & Sahel Alma branches, WhatsApp +961 81 143 065, cs@drinks4lessonline.com.';

      res.render('contact', {
        siteData: pagesService.getSiteData(),
        siteSettings,
        successMessage,
        errorMessage,
        formData,
        layout: 'layout'
      });
    } catch (error) {
      console.error('Error loading contact page:', error);
      (res.locals as any).pageTitle = 'Contact Us';
      res.render('contact', {
        siteData: pagesService.getSiteData(),
        siteSettings: {},
        formData: {}
      });
    }
  });

  app.post('/contact-us', HomeController.contactSubmit);
  app.post('/newsletter', HomeController.newsletterSubmit);

  // Shop routes
  app.get('/api/shop/suggest', ShopController.suggest);
  app.get('/our-categories', ShopController.index);
  app.get('/shop', (req, res, next) => {
    if (Object.keys(req.query).length === 0) {
      res.redirect(301, '/our-categories');
      return;
    }
    next();
  }, ShopController.index);
  app.get('/products', ShopController.index);
  app.get('/on-sale', ShopController.index);
  app.get('/shop/category/:categorySlug', ShopController.index);
  app.get('/shop/brand/:brandSlug', ShopController.index);
  app.get('/shop/category/:categorySlug/brand/:brandSlug', ShopController.index);
  app.get('/shop/product/:slug', ShopController.detail);

  /** Meta Commerce Manager product catalog XML (published products). */
  app.get('/product-feed.xml', FacebookProductFeedController.productFeedXml);
  app.get('/sitemap.xml', SitemapController.index);

  // Backward-compatible product slug redirect (/shop/:slug -> /shop/product/:slug)
  app.get('/shop/:slug', async (req: Request, res: Response, next: NextFunction) => {
    const slug = req.params.slug;
    if (slug && !['category', 'brand', 'product'].includes(slug)) {
      const productService = (await import('../services/productService')).default;
      const product = await productService.getProductBySlug(slug);
      if (product) {
        return res.redirect(301, `/shop/product/${slug}`);
      }
    }
    next();
  });

  app.get('/cart', ShopController.cart);
  app.get('/checkout', ShopController.checkout);
  app.get('/checkout/pay', ShopController.checkoutPay);
  app.get('/checkout/complete', ShopController.checkoutComplete);
  app.get('/checkout/cancel', ShopController.checkoutCancel);
  app.get('/order-success', ShopController.orderSuccess);
  app.get('/order-error', ShopController.orderError);

  // Brands route
  app.get('/brands', async (_req: Request, res: Response) => {
    try {
      const brandService = (await import('../services/brandService')).default;
      const brands = await brandService.getActiveBrands();
      (res.locals as any).pageTitle = 'Brands';
      const brandOg = brands.find((b: { logo_url?: string | null }) => b.logo_url && String(b.logo_url).trim())?.logo_url;
      if (brandOg) (res.locals as any).pageImage = String(brandOg).trim();
      res.render('brands', { brands });
    } catch (error) {
      console.error('Error rendering brands page:', error);
      res.status(500).send('Internal Server Error');
    }
  });

  // Shop API routes
  app.get('/api/cart', ShopController.getCartJson);
  app.post('/api/cart/add', ShopController.addToCart);
  app.post('/api/cart/update', ShopController.updateCartItem);
  app.post('/api/cart/remove', ShopController.removeCartItem);
  app.get('/api/product/:id', ShopController.getProductDetails);
  app.post('/api/checkout', ShopController.processCheckout);
  app.post('/api/discount/validate', ShopController.validateDiscount);
  app.post('/api/reviews/submit', ShopController.submitReview);
  app.get('/api/reviews/product/:product_id', ShopController.getReviews);
  app.get('/api/shipping/rates', ShopController.getShippingRates);
  app.post('/api/shipping/rates', ShopController.getShippingRates);
  app.get('/api/shipping/cities', ShopController.getShippingCities);
  app.get('/api/shipping/states', ShopController.getShippingStates);
  app.get('/api/shipping/lebanon-areas', ShopController.getLebanonAreas);
  app.get('/api/checkout/payment-methods', ShopController.getCheckoutPaymentMethods);

  // OAuth routes
  app.get('/auth/google', AuthController.googleLogin);
  app.get('/auth/google/callback', AuthController.googleCallback);
  app.get('/auth/microsoft', AuthController.microsoftLogin);
  app.get('/auth/microsoft/callback', AuthController.microsoftCallback);
  app.get('/auth/facebook', AuthController.facebookLogin);
  app.get('/auth/facebook/callback', AuthController.facebookCallback);

  // Customer pages
  app.get('/customer/account', CustomerController.account);
  app.get('/customer/orders', CustomerController.ordersPage);
  app.get('/customer/orders/:orderNumber', CustomerController.orderDetailPage);
  app.post('/customer/orders/:orderNumber/again', CustomerController.orderAgain);
  app.post('/api/customer/orders/:orderNumber/review', CustomerController.submitOrderReview);
  app.get('/customer/addresses', CustomerController.addressesPage);
  app.get('/customer/wishlist', CustomerController.wishlistPage);
  app.get('/wishlist', CustomerController.wishlistPage);
  app.get('/customer/login', CustomerController.loginPage);
  app.get('/customer/register', CustomerController.registerPage);
  app.get('/customer/forgot-password', CustomerController.forgotPasswordPage);
  app.get('/customer/reset-password/:token', CustomerController.resetPasswordPage);

  // Customer API routes
  app.post('/api/customer/register', CustomerController.register);
  app.post('/api/customer/login', CustomerController.login);
  app.post('/api/customer/forgot-password', CustomerController.forgotPassword);
  app.post('/api/customer/reset-password', CustomerController.resetPassword);
  app.post('/api/customer/logout', CustomerController.logout);
  app.get('/logout', CustomerController.logoutRedirect);
  app.get('/api/customer/profile', CustomerController.getProfile);
  app.post('/api/customer/profile', CustomerController.updateProfile);
  app.get('/api/customer/orders', CustomerController.getOrders);
  app.get('/api/customer/orders/:orderId/track', CustomerController.trackOrder);
  app.get('/api/customer/orders/:orderId', CustomerController.getOrder);
  app.get('/api/customer/addresses', CustomerController.getAddresses);
  app.post('/api/customer/addresses', CustomerController.addAddress);
  app.put('/api/customer/addresses/:addressId', CustomerController.updateAddress);
  app.delete('/api/customer/addresses/:addressId', CustomerController.deleteAddress);
  app.get('/api/customer/wishlist', CustomerController.getWishlist);
  app.post('/api/customer/wishlist/add', CustomerController.addToWishlist);
  app.post('/api/customer/wishlist/remove', CustomerController.removeFromWishlist);

  // Dynamic CMS page handler (our-story, faqs, careers, privacy-policy, terms-and-conditions, shipment-policy, etc.)
  app.get('/:pageSlug', async (req: Request, res: Response, next: NextFunction) => {
    const pageSlug = req.params.pageSlug;

    const staticFileExtensions = ['.css', '.js', '.json', '.xml', '.jpg', '.jpeg', '.png', '.gif', '.svg', '.webp', '.ico', '.woff', '.woff2', '.ttf', '.eot', '.pdf', '.zip', '.txt', '.html', '.htm', '.mp4', '.webm'];
    const isStaticFile = staticFileExtensions.some(ext => pageSlug.toLowerCase().endsWith(ext));

    if (pageSlug.startsWith('admin') || isStaticFile || ['on-sale', 'blog', 'shop', 'cart', 'checkout'].includes(pageSlug.toLowerCase())) {
      return next();
    }

    if (pageSlug === 'contact') {
      return res.redirect(301, '/contact-us');
    }

    try {
      const page = await adminPagesService.getPageBySlug(pageSlug);
      if (page && page.status === 'published') {
        (res.locals as any).pageContent = page.content || '';
        (res.locals as any).selected = page.slug || pageSlug;
        (res.locals as any).pageTitle = page.title || pageSlug;
        (res.locals as any).pageDescription = (page as any).metaDescription || page.description || '';
        (res.locals as any).pageImage = page.pageImage || '';

        const pagePhotos = await adminPagesService.getPagePhotos(page.id);
        (res.locals as any).pagePhotos = pagePhotos || [];

        res.render('page');
      } else {
        next();
      }
    } catch (error) {
      console.error('Error loading dynamic page:', error);
      next();
    }
  });

  // Admin routes
  app.get('/admin', (_req: Request, res: Response) => {
    res.redirect('/admin/login');
  });

  app.use('/admin', async (req: Request, res: Response, next: NextFunction) => {
    try {
      let currentLanguage: SupportedLanguage = 'en';
      if (req.session && (req.session as any).language) {
        const sessionLang = (req.session as any).language;
        if (i18nService.isSupportedLanguage(sessionLang)) {
          currentLanguage = sessionLang;
        }
      } else if (req.session && (req.session as any).user) {
        const userLang = await usersService.getUserById((req.session as any).user.id);
        if (userLang && (userLang as any).language && i18nService.isSupportedLanguage((userLang as any).language)) {
          currentLanguage = (userLang as any).language as SupportedLanguage;
        }
      }

      if (req.path === '/login') {
        (res.locals as any).layout = false;
      } else {
        (res.locals as any).layout = 'admin-layout';
        (res.locals as any).user = (req.session && (req.session as any).user) ? (req.session as any).user : null;

        const adminMenuService = AdminMenuService.getInstance();
        const currentPath = req.baseUrl + req.path;
        let adminMenu: any[] = await adminMenuService.getMenuWithCurrent(currentPath, currentLanguage);

        if (req.session && (req.session as any).user) {
          const user = await usersService.getUserById((req.session as any).user.id);
          if (user && user.role) {
            const filterByRole = (items: any[]): any[] => {
              return items.filter(item => {
                if (!item.isVisible) return false;
                if (item.roles.length === 0 || item.roles.includes(user.role)) {
                  if (item.children && item.children.length > 0) {
                    item.children = filterByRole(item.children);
                  }
                  return true;
                }
                return false;
              });
            };
            adminMenu = filterByRole(adminMenu);
          }
        }

        const pagesMenuItem = adminMenu.find((item: any) => item.title === 'Pages' || item.text === 'Pages' || item.url === '/admin/pages');
        if (pagesMenuItem) {
          try {
            const isPagesRoute = req.path === '/admin/pages' || req.path.startsWith('/admin/pages/');
            const currentTag = req.query.tag as string;
            if (isPagesRoute) pagesMenuItem.current = true;
            if (pagesMenuItem.children) {
              pagesMenuItem.children = pagesMenuItem.children.filter((child: any) =>
                child.title !== 'Tags' && child.text !== 'Tags'
              );
            }
            const topTags = await adminPagesService.getTopTags(10);
            if (!pagesMenuItem.children) pagesMenuItem.children = [];
            topTags.forEach((tag: any) => {
              const isActive = isPagesRoute && currentTag === tag.slug;
              pagesMenuItem.children.push({
                id: `tag-${tag.id}`,
                title: tag.name,
                text: tag.name,
                url: `/admin/pages?tag=${encodeURIComponent(tag.slug)}`,
                parentId: pagesMenuItem.id,
                order: pagesMenuItem.children.length + 1,
                icon: 'fa fa-tag',
                roles: [],
                isVisible: true,
                current: isActive
              });
            });
            if (isPagesRoute && !currentTag && pagesMenuItem.children.length > 0) {
              const parentLink = pagesMenuItem.children.find((child: any) => child.url === pagesMenuItem.url);
              if (parentLink) parentLink.current = true;
            }
          } catch (error) {
            console.error('Error injecting tags into Pages menu:', error);
          }
        }

        (res.locals as any).adminMenu = adminMenu;
        const themeClasses = await themeService.getThemeClasses();
        (res.locals as any).themeClasses = themeClasses.join(' ');
        (res.locals as any).currentTheme = await themeService.getCurrentTheme();
      }

      (res.locals as any).currentLanguage = currentLanguage;
      (res.locals as any).t = (key: string, params?: Record<string, string | number>) => {
        return i18nService.translate(key, currentLanguage, params);
      };
      (res.locals as any).supportedLanguages = i18nService.getSupportedLanguages();
      (res.locals as any).getLanguageName = (lang: SupportedLanguage) => {
        return i18nService.getLanguageName(lang);
      };
      (res.locals as any).htmlDir = currentLanguage === 'ar' ? 'rtl' : 'ltr';
      (res.locals as any).htmlLang = currentLanguage;
      next();
    } catch (error) {
      console.error('Error in admin layout middleware:', error);
      next();
    }
  });

  app.use('/admin', adminRoutes);
}

/**
 * Configure 404 error handler
 */
export function configure404Handler(app: Express): void {
  app.use((req: Request, res: Response) => {
    try {
      const siteData = pagesService.getSiteData();
      const siteTitle = siteData.name || 'Drinks4Less';

      const seoData = pagesService.getSeoData('404', {
        pageTitle: `Page Not Found - ${siteTitle}`,
        pageDescription: 'The page you are looking for could not be found.',
        pageKeywords: '404, page not found',
        pageUrl: `${siteData.domain}${req.path}`,
        pageImage: siteData.logo,
        pageType: 'website',
        pageRobots: 'noindex, nofollow'
      });

      (res.locals as any).bodyClass = '404';
      res.status(404).render('404', seoData);
    } catch (error) {
      console.error('Error in 404 handler:', error);
      (res.locals as any).bodyClass = '404';
      res.status(404).render('404', {
        pageTitle: 'Page Not Found',
        pageDescription: 'The page you are looking for could not be found.',
        pageKeywords: '404, page not found'
      });
    }
  });
}

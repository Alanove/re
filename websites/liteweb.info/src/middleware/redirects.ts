import { redirectService } from '../services/redirectService.js';
import { asyncHandler } from './asyncHandler.js';

/** 301 any leftover *.html URL to the extensionless path (keeps /ar prefix). */
export const htmlExtensionRedirect = asyncHandler(async (req, res, next) => {
  if ((req.method !== 'GET' && req.method !== 'HEAD') || req.path.startsWith('/admin') || req.path.startsWith('/uploads/')) {
    next();
    return;
  }
  if (!req.path.toLowerCase().endsWith('.html')) {
    next();
    return;
  }
  const without = req.path.replace(/\.html$/i, '');
  const target = without === '/index' || without === '/ar/index' ? (without.startsWith('/ar') ? '/ar' : '/') : without || '/';
  const query = req.originalUrl.includes('?') ? req.originalUrl.slice(req.originalUrl.indexOf('?')) : '';
  res.redirect(301, `${target}${query}`);
});

export const legacyRedirects = asyncHandler(async (req, res, next) => {
  if ((req.method !== 'GET' && req.method !== 'HEAD') || req.path.startsWith('/admin') || req.path.startsWith('/uploads/')) {
    next();
    return;
  }
  const target = await redirectService.resolve(req.path);
  if (!target) {
    next();
    return;
  }
  const query = req.originalUrl.includes('?') ? req.originalUrl.slice(req.originalUrl.indexOf('?')) : '';
  res.redirect(301, `${target}${query}`);
});

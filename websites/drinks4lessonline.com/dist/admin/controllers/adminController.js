"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.AdminController = void 0;
const adminMenuService_1 = require("../services/adminMenuService");
const usersService_1 = require("../services/usersService");
const siteSettingsService_1 = require("../services/siteSettingsService");
const env_config_1 = require("../../src/config/env.config");
const captchaService_1 = require("../../src/services/captchaService");
const menuService = adminMenuService_1.AdminMenuService.getInstance();
const siteSettingsService = siteSettingsService_1.SiteSettingsService.getInstance();
class AdminController {
    static async login(req, res) {
        try {
            const siteTitle = await siteSettingsService.getSiteTitle();
            const error = req.query.error;
            const csrfToken = res.locals.csrfToken || '';
            if (!csrfToken) {
                console.warn(`[LOGIN DEBUG] WARNING: CSRF token is empty when rendering login page`);
            }
            else {
                console.log(`[LOGIN DEBUG] CSRF token available for login page:`, {
                    token: csrfToken.substring(0, 15) + '...',
                    sessionId: req.sessionID ? req.sessionID.substring(0, 15) + '...' : 'none'
                });
            }
            res.set({
                'Cache-Control': 'no-store, no-cache, must-revalidate, private',
                'Pragma': 'no-cache',
                'Expires': '0',
                'X-Content-Type-Options': 'nosniff',
                'X-Frame-Options': 'DENY'
            });
            res.render('auth/login', {
                title: 'Admin Login',
                siteTitle: siteTitle,
                isDevelopment: env_config_1.envConfig.nodeEnv !== 'production',
                error: error || undefined,
                csrfToken: csrfToken,
                layout: false
            });
        }
        catch (error) {
            console.error('Error rendering login page:', error);
            res.status(500).send('Internal Server Error');
        }
    }
    static async loginPost(req, res) {
        try {
            console.log(`[LOGIN POST] Starting login process`);
            res.set({
                'Cache-Control': 'no-store, no-cache, must-revalidate, private',
                'Pragma': 'no-cache',
                'Expires': '0'
            });
            const { email, password } = req.body;
            const captchaToken = typeof req.body?.captcha === 'string' ? req.body.captcha : '';
            console.log(`[LOGIN POST] Email: ${email ? email.substring(0, 5) + '...' : 'missing'}, Password: ${password ? 'provided' : 'missing'}`);
            if (!email || !password) {
                console.log(`[LOGIN POST] Validation failed: missing email or password`);
                const siteTitle = await siteSettingsService.getSiteTitle();
                return res.render('auth/login', {
                    title: 'Admin Login',
                    siteTitle: siteTitle,
                    isDevelopment: env_config_1.envConfig.nodeEnv !== 'production',
                    error: 'Email and password are required.',
                    layout: false
                });
            }
            if (!captchaService_1.captchaService.isValid(captchaToken, 'admin-login', typeof req.ip === 'string' ? req.ip : '')) {
                const siteTitle = await siteSettingsService.getSiteTitle();
                return res.render('auth/login', {
                    title: 'Admin Login',
                    siteTitle,
                    isDevelopment: env_config_1.envConfig.nodeEnv !== 'production',
                    error: captchaService_1.CAPTCHA_FAILED_MESSAGE,
                    csrfToken: res.locals.csrfToken || '',
                    layout: false
                });
            }
            console.log(`[LOGIN POST] Authenticating user...`);
            const user = await usersService_1.usersService.authenticateUser(email, password);
            if (user) {
                console.log(`[LOGIN POST] ✅ Authentication SUCCESS for user: ${user.email}`);
                req.session.user = {
                    id: user.id,
                    name: user.name,
                    email: user.email,
                    role: user.role
                };
                req.session.save((err) => {
                    if (err) {
                        console.error('[LOGIN POST] ❌ Session save failed:', err);
                        siteSettingsService.getSiteTitle().then((siteTitle) => {
                            res.render('auth/login', {
                                title: 'Admin Login',
                                siteTitle,
                                isDevelopment: env_config_1.envConfig.nodeEnv !== 'production',
                                error: 'Session error. Please try again.',
                                layout: false
                            });
                        });
                        return;
                    }
                    console.log(`[LOGIN POST] Session saved, redirecting to dashboard. Session ID: ${req.sessionID ? req.sessionID.substring(0, 15) + '...' : 'none'}`);
                    res.redirect('/admin/dashboard');
                });
            }
            else {
                console.log(`[LOGIN POST] ❌ Authentication FAILED: Invalid credentials`);
                const siteTitle = await siteSettingsService.getSiteTitle();
                res.render('auth/login', {
                    title: 'Admin Login',
                    siteTitle: siteTitle,
                    isDevelopment: env_config_1.envConfig.nodeEnv !== 'production',
                    error: 'Invalid email or password.',
                    layout: false
                });
            }
        }
        catch (error) {
            console.error('[LOGIN POST] ❌ ERROR during login:', error);
            const siteTitle = await siteSettingsService.getSiteTitle();
            res.render('auth/login', {
                title: 'Admin Login',
                siteTitle: siteTitle,
                isDevelopment: env_config_1.envConfig.nodeEnv !== 'production',
                error: 'An error occurred during login.',
                layout: false
            });
        }
    }
    static async logout(req, res) {
        try {
            req.session.destroy((err) => {
                if (err) {
                    console.error('Error destroying session:', err);
                }
                res.redirect('/admin/login');
            });
        }
        catch (error) {
            console.error('Error during logout:', error);
            res.redirect('/admin/login');
        }
    }
    static requireAuth(req, res, next) {
        if (req.session && req.session.user) {
            next();
        }
        else {
            res.redirect('/admin/login');
        }
    }
    static requireApiAuth(req, res, next) {
        if (req.session && req.session.user) {
            next();
        }
        else {
            res.status(401).json({
                success: false,
                message: 'Authentication required. Please log in to access this API endpoint.'
            });
        }
    }
}
exports.AdminController = AdminController;
//# sourceMappingURL=adminController.js.map
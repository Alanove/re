"use strict";
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __importStar = (this && this.__importStar) || (function () {
    var ownKeys = function(o) {
        ownKeys = Object.getOwnPropertyNames || function (o) {
            var ar = [];
            for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) ar[ar.length] = k;
            return ar;
        };
        return ownKeys(o);
    };
    return function (mod) {
        if (mod && mod.__esModule) return mod;
        var result = {};
        if (mod != null) for (var k = ownKeys(mod), i = 0; i < k.length; i++) if (k[i] !== "default") __createBinding(result, mod, k[i]);
        __setModuleDefault(result, mod);
        return result;
    };
})();
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.HomeController = exports.DEFAULT_TESTIMONIALS = void 0;
const sliderService_1 = require("../../admin/services/sliderService");
const pagesService_1 = require("../../admin/services/pagesService");
const emailService_1 = __importDefault(require("../services/emailService"));
const siteSettingsService_1 = require("../../admin/services/siteSettingsService");
const pagesService_2 = __importDefault(require("../services/pagesService"));
const encryptionService_1 = __importDefault(require("../services/encryptionService"));
const database_1 = require("../config/database");
const env_config_1 = require("../config/env.config");
const turnstile_1 = require("../utils/turnstile");
const sliderService = sliderService_1.SliderService.getInstance();
const adminPagesService = pagesService_1.PagesService.getInstance();
const siteSettingsService = siteSettingsService_1.SiteSettingsService.getInstance();
const LIVE_FEATURED_ORDER = [
    'jw-red-75cl-j-w-black-20cl-free',
    'chivas-regal-12y-old-75cl-40-degree',
    'easy-drink-cosmopolitan-12500-ml',
    'jw-black-75cl-12y-j-w-black-20cl-free',
    'jagermeister-70cl-vol-35',
    'arak-ksara-75cl',
    'black-white-75cl',
    'william-lawsons-whisky-75-cl',
    'ballantines-75cl',
    'bells-original-1-litre',
    'chanceler-121l',
    'arak-brun-70cl',
    'haig-gold-label-old-70-cl',
    'clan-macgregor-1-l',
    'grants-triple-wood-75cl'
];
exports.DEFAULT_TESTIMONIALS = [
    { quote: 'Top service w 3endon min kill chi! El talbiyeh kenet sahle, w el delivery 3al waqt. Ra7 del itlob men hon akid!', name: 'Nabil H.' },
    { quote: 'Great prices and super reliable delivery! Highly recommended!', name: 'Jad K.' },
    { quote: 'I recently discovered drinks4lessonline, and I couldn’t be happier! The website is easy to navigate, with a great selection of products and amazing prices. Definitely my go-to for tobacco and beverages.', name: 'Rania R.' },
    { quote: 'Service kan kteer ra2e! Wide selection of tobacco w mashroobat, w el delivery ken serii3.', name: 'Joe M.' },
    { quote: 'Se3r momtaz', name: 'Bassel D.' }
];
class HomeController {
    static async index(req, res) {
        try {
            sliderService.reloadData();
            const slides = await sliderService.getActiveSlides();
            const productService = (await Promise.resolve().then(() => __importStar(require('../services/productService')))).default;
            const categoryService = (await Promise.resolve().then(() => __importStar(require('../services/categoryService')))).default;
            const allCategories = await categoryService.getCategoryTree();
            const shopRootSlugs = ['cigarettes', 'cigars', 'shisha', 'spirits', 'wines', 'gifts'];
            const shopRoots = shopRootSlugs
                .map((slug) => allCategories.find((c) => String(c.slug).toLowerCase() === slug))
                .filter(Boolean);
            const featuredResult = await productService.getProducts({
                is_active: true,
                status: 'published',
                is_featured: true,
                page: 1,
                limit: 20,
                sort_by: 'created_at',
                sort_order: 'DESC'
            });
            const featuredProducts = (featuredResult.products || [])
                .sort((a, b) => {
                const ai = LIVE_FEATURED_ORDER.indexOf(String(a.slug));
                const bi = LIVE_FEATURED_ORDER.indexOf(String(b.slug));
                return (ai === -1 ? 999 : ai) - (bi === -1 ? 999 : bi);
            })
                .slice(0, 15);
            await productService.attachColorOptionsForListing(featuredProducts);
            let blogPosts = [];
            try {
                const blogRes = await adminPagesService.getPagesWithPagination({
                    page: 1,
                    itemsPerPage: 3,
                    status: 'published',
                    tag: 'blog'
                });
                blogPosts = blogRes.pages || [];
            }
            catch {
                blogPosts = [];
            }
            let testimonials = exports.DEFAULT_TESTIMONIALS;
            try {
                const allSettings = await siteSettingsService.getAllSettings();
                if (Array.isArray(allSettings.homepageTestimonials) && allSettings.homepageTestimonials.length > 0) {
                    testimonials = allSettings.homepageTestimonials;
                }
            }
            catch {
            }
            const customerId = req.session.user?.id;
            let wishlistProductIds = [];
            if (customerId) {
                try {
                    const [wRows] = await database_1.db.query('SELECT product_id FROM wishlists WHERE customer_id = ?', [customerId]);
                    wishlistProductIds = wRows.map((r) => Number(r.product_id));
                }
                catch {
                    wishlistProductIds = [];
                }
            }
            res.render('index', {
                slides,
                shopRoots,
                featuredProducts,
                blogPosts,
                testimonials,
                wishlistProductIds
            });
        }
        catch (error) {
            console.error('Error rendering home page:', error);
            res.status(500).send('Internal Server Error');
        }
    }
    static async contactSubmit(req, res) {
        try {
            const { name, email, subject, message, phone } = req.body;
            const errors = [];
            if (env_config_1.envConfig.turnstileSecretKey) {
                const token = req.body['cf-turnstile-response'];
                const remoteip = typeof req.ip === 'string' ? req.ip : undefined;
                const valid = await (0, turnstile_1.verifyTurnstileToken)(token, remoteip);
                if (!valid) {
                    req.session.contactError = 'Security verification failed. Please try again.';
                    req.session.contactForm = req.body;
                    return res.redirect('/contact-us');
                }
            }
            if (!name || name.trim().length === 0)
                errors.push('Name is required');
            const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
            if (!email || !emailRegex.test(email))
                errors.push('Please enter a valid email address');
            const finalSubject = (subject && subject.trim()) ? subject.trim() : 'Website Inquiry';
            if (!message || message.trim().length === 0)
                errors.push('Message is required');
            if (errors.length > 0) {
                req.session.contactError = errors.join(', ');
                req.session.contactForm = req.body;
                return res.redirect('/contact-us');
            }
            const siteSettings = await siteSettingsService.getAllSettings();
            const siteData = pagesService_2.default.getSiteData();
            const adminEmail = emailService_1.default.resolveNotificationEmail(siteSettings.contactEmail || siteData.email);
            const reference = `CF-${Date.now().toString().slice(-8)}`;
            const safeName = String(name).replace(/</g, '&lt;');
            const safeMsg = String(message).replace(/</g, '&lt;').replace(/\n/g, '<br>');
            const phoneLine = phone && String(phone).trim()
                ? `<p><strong>Phone:</strong> ${String(phone).trim().replace(/</g, '&lt;')}</p>`
                : '';
            const sent = await emailService_1.default.sendEmail({
                to: adminEmail,
                replyTo: email,
                subject: `Contact Form ${reference}: ${finalSubject}`,
                html: `
          <h3>New Contact Form Submission ${reference}</h3>
          <p><strong>Name:</strong> ${safeName}</p>
          <p><strong>Email:</strong> ${String(email).replace(/</g, '&lt;')}</p>
          ${phoneLine}
          <p><strong>Subject:</strong> ${finalSubject.replace(/</g, '&lt;')}</p>
          <p><strong>Message:</strong></p>
          <p>${safeMsg}</p>
        `
            });
            await emailService_1.default.sendEmail({
                to: email,
                subject: `We received your message (${reference}) — Drinks4Less`,
                html: `<p>Thank you ${safeName}. We received your message and will reply shortly.</p><p><strong>Reference:</strong> ${reference}</p><p>${safeMsg}</p>`
            });
            if (!sent) {
                req.session.contactError = 'There was a problem sending your message. Please try again later.';
                req.session.contactForm = req.body;
                return res.redirect('/contact-us');
            }
            req.session.contactSuccess = `Your message has been sent. Reference number: ${reference}. We will get back to you soon.`;
            return res.redirect('/contact-us');
        }
        catch (error) {
            console.error('Error submitting contact form:', error);
            res.status(500).send('Internal Server Error');
        }
    }
    static async newsletterSubmit(req, res) {
        const isAjax = req.get('Accept')?.includes('application/json') || req.xhr === true;
        const sendJson = (success, message, status = success ? 200 : 400) => {
            if (isAjax) {
                res.status(status).json({ success, message });
                return;
            }
            if (success)
                req.session.newsletterSuccess = message;
            else
                req.session.newsletterError = message;
            res.redirect(req.headers.referer || '/');
        };
        try {
            if (env_config_1.envConfig.turnstileSecretKey) {
                const token = req.body['cf-turnstile-response'] || req.body?.cf_turnstile_response;
                const remoteip = typeof req.ip === 'string' ? req.ip : undefined;
                const valid = await (0, turnstile_1.verifyTurnstileToken)(token, remoteip);
                if (!valid) {
                    sendJson(false, 'Security verification failed. Please try again.');
                    return;
                }
            }
            const email = (req.body?.email || '').trim().toLowerCase();
            const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
            if (!email || !emailRegex.test(email)) {
                sendJson(false, 'Please enter a valid email address.');
                return;
            }
            const { content: contentEncrypted, iv } = encryptionService_1.default.encrypt({ email });
            await database_1.db.query('INSERT INTO newsletter_subscribers (content_encrypted, iv) VALUES (?, ?)', [contentEncrypted, iv]);
            sendJson(true, 'Thank you for subscribing!');
            return;
        }
        catch (error) {
            console.error('Error submitting newsletter:', error);
            sendJson(false, 'Something went wrong. Please try again.', 500);
            return;
        }
    }
}
exports.HomeController = HomeController;
//# sourceMappingURL=homeController.js.map
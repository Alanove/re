"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.HomeController = void 0;
const homePageSectionService_1 = require("../../admin/services/homePageSectionService");
const emailService_1 = __importDefault(require("../services/emailService"));
const siteSettingsService_1 = require("../../admin/services/siteSettingsService");
const pagesService_1 = __importDefault(require("../services/pagesService"));
const encryptionService_1 = __importDefault(require("../services/encryptionService"));
const database_1 = require("../config/database");
const captchaService_1 = require("../services/captchaService");
const homePageSectionService = homePageSectionService_1.HomePageSectionService.getInstance();
const siteSettingsService = siteSettingsService_1.SiteSettingsService.getInstance();
class HomeController {
    static async index(req, res) {
        try {
            const homeSections = await homePageSectionService.resolveForStorefront();
            const slider = (homeSections || []).find((s) => s.type === 'slider');
            const firstSlide = slider?.slides?.[0];
            if (firstSlide) {
                const raw = firstSlide.image || '/images/d4l/hero.webp';
                const imgPath = (String(raw).indexOf('http') === 0 || String(raw).charAt(0) === '/')
                    ? String(raw)
                    : ('/images/slide/' + raw);
                const isBaked = /\/images\/d4l\/hero\.webp/i.test(imgPath);
                const assetV = res.locals.assetVersion || '1';
                res.locals.heroPreloadUrl = imgPath + (isBaked ? `?v=${assetV}` : '');
            }
            res.render('index', {
                homeSections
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
            const captchaToken = typeof req.body?.captcha === 'string' ? req.body.captcha : '';
            if (!captchaService_1.captchaService.isValid(captchaToken, 'contact', typeof req.ip === 'string' ? req.ip : '')) {
                req.session.contactError = captchaService_1.CAPTCHA_FAILED_MESSAGE;
                req.session.contactForm = req.body;
                return res.redirect('/contact-us');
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
            const siteData = pagesService_1.default.getSiteData();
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
            const captchaToken = typeof req.body?.captcha === 'string' ? req.body.captcha : '';
            if (!captchaService_1.captchaService.isValid(captchaToken, 'newsletter', typeof req.ip === 'string' ? req.ip : '')) {
                sendJson(false, captchaService_1.CAPTCHA_FAILED_MESSAGE);
                return;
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
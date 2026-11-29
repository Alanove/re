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
Object.defineProperty(exports, "__esModule", { value: true });
exports.DashboardController = void 0;
exports.resolveDashboardRange = resolveDashboardRange;
const child_process_1 = require("child_process");
const fs = __importStar(require("fs"));
const path = __importStar(require("path"));
const siteSettingsService_1 = require("../services/siteSettingsService");
const pagesService_1 = require("../services/pagesService");
const menuService_1 = require("../services/menuService");
const orderManagementService_1 = require("../services/orderManagementService");
const reportsService_1 = require("../services/reportsService");
const ecommerceSettingsService_1 = require("../services/ecommerceSettingsService");
const i18nService_1 = require("../services/i18nService");
const brainsSyncControl_1 = require("../../src/services/brainsSyncControl");
const siteSettingsService = siteSettingsService_1.SiteSettingsService.getInstance();
const pagesService = pagesService_1.PagesService.getInstance();
const menuDataService = menuService_1.MenuService.getInstance();
const orderManagementService = orderManagementService_1.OrderManagementService.getInstance();
const reportsService = reportsService_1.ReportsService.getInstance();
const ecommerceSettingsService = ecommerceSettingsService_1.EcommerceSettingsService.getInstance();
const DASHBOARD_RANGES = ['7', '30', '90', 'this-week', 'last-week', 'this-month', 'last-month', 'this-year', 'last-year'];
function startOfDay(date) {
    const copy = new Date(date);
    copy.setHours(0, 0, 0, 0);
    return copy;
}
function mondayOf(date) {
    const day = startOfDay(date);
    const weekday = day.getDay();
    const mondayOffset = weekday === 0 ? 6 : weekday - 1;
    day.setDate(day.getDate() - mondayOffset);
    return day;
}
function resolveDashboardRange(value, now = new Date()) {
    const key = typeof value === 'string' && DASHBOARD_RANGES.includes(value)
        ? value
        : '30';
    const tomorrow = startOfDay(now);
    tomorrow.setDate(tomorrow.getDate() + 1);
    if (key === '7' || key === '30' || key === '90') {
        const start = new Date(tomorrow);
        start.setDate(start.getDate() - Number(key));
        return { key, start, end: tomorrow };
    }
    if (key === 'this-week') {
        return { key, start: mondayOf(now), end: tomorrow };
    }
    if (key === 'last-week') {
        const thisMonday = mondayOf(now);
        const start = new Date(thisMonday);
        start.setDate(start.getDate() - 7);
        return { key, start, end: thisMonday };
    }
    if (key === 'this-month') {
        return { key, start: new Date(now.getFullYear(), now.getMonth(), 1), end: tomorrow };
    }
    if (key === 'last-month') {
        const start = new Date(now.getFullYear(), now.getMonth() - 1, 1);
        const end = new Date(now.getFullYear(), now.getMonth(), 1);
        return { key, start, end };
    }
    if (key === 'this-year') {
        return { key, start: new Date(now.getFullYear(), 0, 1), end: tomorrow };
    }
    const start = new Date(now.getFullYear() - 1, 0, 1);
    return { key, start, end: new Date(now.getFullYear(), 0, 1) };
}
function dashboardRange(value) {
    return resolveDashboardRange(value).key;
}
function canManageBrains(req) {
    const role = req.session?.user?.role;
    return role === 'Super Admin' || role === 'Admin';
}
function startBrainsProcess() {
    if ((0, brainsSyncControl_1.brainsLockHeld)())
        return false;
    const production = process.env.NODE_ENV === 'production';
    const args = production
        ? [path.resolve(process.cwd(), 'dist/src/scripts/sync-brains-stock.js'), '--now']
        : ['-r', 'ts-node/register/transpile-only', path.resolve(process.cwd(), 'src/scripts/sync-brains-stock.ts'), '--now'];
    const child = (0, child_process_1.spawn)(process.execPath, args, {
        cwd: process.cwd(),
        detached: true,
        stdio: 'ignore',
        env: process.env
    });
    child.unref();
    return true;
}
class DashboardController {
    static async dashboardEcommerce(req, res) {
        try {
            const siteTitle = await siteSettingsService.getSiteTitle();
            const t = await i18nService_1.i18nService.getTranslations(req);
            const range = resolveDashboardRange(req.query.range);
            const rangeKey = range.key;
            const rangeStart = range.start;
            const rangeEnd = range.end;
            const [recentOrdersResult, dailySales, bestSelling, topBuyers, lowStock, settings] = await Promise.all([
                orderManagementService.getAllOrders(1, 5),
                reportsService.getDailySales(rangeStart, rangeEnd),
                reportsService.getBestSellingProductsBetween(rangeStart, rangeEnd, 8),
                reportsService.getTopBuyers(rangeStart, rangeEnd, 8),
                reportsService.getLowStockProducts().then(rows => rows.slice(0, 5)),
                ecommerceSettingsService.getSettings()
            ]);
            const manageBrains = canManageBrains(req);
            let brainsSchedule = { enabled: true, hour: 10 };
            let brainsStatus = null;
            let brainsRunning = false;
            if (manageBrains) {
                brainsSchedule = await (0, brainsSyncControl_1.readBrainsSchedule)();
                brainsStatus = (0, brainsSyncControl_1.readBrainsStatus)();
                brainsRunning = (0, brainsSyncControl_1.brainsLockHeld)();
            }
            const currencySymbol = settings.currency_symbol || '$';
            const chartData = {
                labels: dailySales.days.map((day) => day.date.slice(5)),
                revenue: dailySales.days.map((day) => day.revenue),
                orders: dailySales.days.map((day) => day.orders),
                units: dailySales.days.map((day) => day.units),
                products: bestSelling.map((product) => ({
                    name: product.product_name,
                    sold: product.total_sold,
                    revenue: product.total_revenue
                })),
                buyers: topBuyers.map((buyer) => ({
                    email: buyer.email,
                    orders: buyer.total_orders,
                    spent: buyer.total_spent
                }))
            };
            res.render('dashboard/ecommerce', {
                title: 'E-commerce Dashboard',
                pageTitle: typeof t !== 'undefined' ? t('dashboard.ecommerce') : 'E-commerce Dashboard',
                pageSubtitle: typeof t !== 'undefined' ? t('dashboard.ecommerceSubtitle') : 'Orders, customers & inventory',
                siteTitle,
                t,
                recentOrders: recentOrdersResult.orders,
                lowStock,
                dailySales,
                currencySymbol,
                rangeKey,
                rangeFrom: rangeStart.toLocaleDateString('en-GB'),
                rangeTo: new Date(rangeEnd.getTime() - 1).toLocaleDateString('en-GB'),
                chartDataJson: JSON.stringify(chartData).replace(/</g, '\\u003c'),
                dashboardView: 'ecommerce',
                canManageBrains: manageBrains,
                brainsSchedule,
                brainsStatus,
                brainsRunning,
                brainsNotice: typeof req.query.brains === 'string' ? req.query.brains : ''
            });
        }
        catch (error) {
            console.error('Error rendering e-commerce dashboard:', error);
            res.status(500).send('Internal Server Error');
        }
    }
    static async saveBrainsSchedule(req, res) {
        if (!canManageBrains(req)) {
            res.status(403).send('Forbidden');
            return;
        }
        const range = dashboardRange(req.body?.range);
        const hour = Number(req.body?.hour);
        if (!Number.isInteger(hour) || hour < 0 || hour > 23) {
            res.redirect(`/admin/dashboard?range=${range}&brains=invalid`);
            return;
        }
        try {
            await (0, brainsSyncControl_1.saveBrainsSchedule)({ enabled: req.body?.enabled === '1', hour });
            res.redirect(`/admin/dashboard?range=${range}&brains=saved`);
        }
        catch (error) {
            console.error('Error saving Brains schedule:', error);
            res.redirect(`/admin/dashboard?range=${range}&brains=error`);
        }
    }
    static async runBrainsSync(req, res) {
        if (!canManageBrains(req)) {
            res.status(403).send('Forbidden');
            return;
        }
        const range = dashboardRange(req.body?.range);
        const started = startBrainsProcess();
        res.redirect(`/admin/dashboard?range=${range}&brains=${started ? 'started' : 'running'}`);
    }
    static async downloadBrainsLog(req, res) {
        if (!canManageBrains(req)) {
            res.status(403).send('Forbidden');
            return;
        }
        if (!fs.existsSync(brainsSyncControl_1.BRAINS_LOG_PATH)) {
            res.status(404).send('No Brains log yet');
            return;
        }
        res.download(brainsSyncControl_1.BRAINS_LOG_PATH, 'brains-sync.log');
    }
    static async dashboardLogs(req, res) {
        try {
            const siteTitle = await siteSettingsService.getSiteTitle();
            const t = await i18nService_1.i18nService.getTranslations(req);
            res.render('dashboard/logs', {
                title: 'Logs',
                pageTitle: typeof t !== 'undefined' ? t('dashboard.logs') : 'Logs',
                pageSubtitle: typeof t !== 'undefined' ? t('dashboard.brainsLogTitle') : 'Brains sync log',
                siteTitle,
                t,
                dashboardView: 'logs',
                canManageBrains: true,
                brainsStatus: (0, brainsSyncControl_1.readBrainsStatus)(),
                brainsRunning: (0, brainsSyncControl_1.brainsLockHeld)(),
                brainsLog: (0, brainsSyncControl_1.readBrainsLogLines)(500)
            });
        }
        catch (error) {
            console.error('Error rendering logs:', error);
            res.status(500).send('Internal Server Error');
        }
    }
    static async dashboardCms(req, res) {
        try {
            const siteTitle = await siteSettingsService.getSiteTitle();
            const allPages = await pagesService.getAllPages();
            const recentPages = allPages.slice(0, 5);
            const totalPages = allPages.length;
            const publishedPages = allPages.filter(page => page.status === 'published').length;
            const draftPages = allPages.filter(page => page.status === 'draft').length;
            const allMenus = await menuDataService.getAllMenus();
            res.render('dashboard/dashboard', {
                title: 'CMS Dashboard',
                pageTitle: 'CMS Dashboard',
                pageSubtitle: `Content & menus – ${siteTitle || 'CMS'}`,
                siteTitle,
                recentPages,
                menuStatistics: {
                    totalMenus: allMenus.length,
                    menuNames: allMenus.map(m => m.name || m.id),
                    totalItems: 0
                },
                allMenus,
                statistics: { totalPages, publishedPages, draftPages },
                dashboardView: 'cms',
                canManageBrains: canManageBrains(req)
            });
        }
        catch (error) {
            console.error('Error rendering CMS dashboard:', error);
            res.status(500).send('Internal Server Error');
        }
    }
    static async dashboardData(req, res) {
        try {
            const allPages = await pagesService.getAllPages();
            const recentPages = allPages.slice(0, 5);
            const totalPages = allPages.length;
            const publishedPages = allPages.filter(page => page.status === 'published').length;
            const draftPages = allPages.filter(page => page.status === 'draft').length;
            const allMenus = await menuDataService.getAllMenus();
            res.json({
                success: true,
                recentPages,
                menuStatistics: {
                    totalMenus: allMenus.length,
                    menuNames: allMenus.map(m => m.name || m.id),
                    totalItems: 0
                },
                statistics: {
                    totalPages,
                    publishedPages,
                    draftPages
                }
            });
        }
        catch (error) {
            console.error('Error getting dashboard data:', error);
            res.status(500).json({
                success: false,
                error: 'Failed to get dashboard data'
            });
        }
    }
}
exports.DashboardController = DashboardController;
//# sourceMappingURL=dashboardController.js.map
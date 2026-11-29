import { spawn } from 'child_process';
import * as fs from 'fs';
import * as path from 'path';
import { Request, Response } from 'express';
import { SiteSettingsService } from '../services/siteSettingsService';
import { PagesService } from '../services/pagesService';
import { MenuService } from '../services/menuService';
import { OrderManagementService } from '../services/orderManagementService';
import { ReportsService } from '../services/reportsService';
import { EcommerceSettingsService } from '../services/ecommerceSettingsService';
import { i18nService } from '../services/i18nService';
import {
  BRAINS_LOG_PATH,
  brainsLockHeld,
  readBrainsLogLines,
  readBrainsSchedule,
  readBrainsStatus,
  saveBrainsSchedule as persistBrainsSchedule
} from '../../src/services/brainsSyncControl';

const siteSettingsService = SiteSettingsService.getInstance();
const pagesService = PagesService.getInstance();
const menuDataService = MenuService.getInstance();
const orderManagementService = OrderManagementService.getInstance();
const reportsService = ReportsService.getInstance();
const ecommerceSettingsService = EcommerceSettingsService.getInstance();

const DASHBOARD_RANGES = ['7', '30', '90', 'this-week', 'last-week', 'this-month', 'last-month', 'this-year', 'last-year'] as const;

export type DashboardRangeKey = (typeof DASHBOARD_RANGES)[number];

function startOfDay(date: Date): Date {
  const copy = new Date(date);
  copy.setHours(0, 0, 0, 0);
  return copy;
}

function mondayOf(date: Date): Date {
  const day = startOfDay(date);
  const weekday = day.getDay();
  const mondayOffset = weekday === 0 ? 6 : weekday - 1;
  day.setDate(day.getDate() - mondayOffset);
  return day;
}

export function resolveDashboardRange(value: unknown, now = new Date()): { key: DashboardRangeKey; start: Date; end: Date } {
  const key: DashboardRangeKey = typeof value === 'string' && (DASHBOARD_RANGES as readonly string[]).includes(value)
    ? value as DashboardRangeKey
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

function dashboardRange(value: unknown): string {
  return resolveDashboardRange(value).key;
}

function canManageBrains(req: Request): boolean {
  const role = (req.session as any)?.user?.role;
  return role === 'Super Admin' || role === 'Admin';
}

function startBrainsProcess(): boolean {
  if (brainsLockHeld()) return false;
  const production = process.env.NODE_ENV === 'production';
  const args = production
    ? [path.resolve(process.cwd(), 'dist/src/scripts/sync-brains-stock.js'), '--now']
    : ['-r', 'ts-node/register/transpile-only', path.resolve(process.cwd(), 'src/scripts/sync-brains-stock.ts'), '--now'];
  const child = spawn(process.execPath, args, {
    cwd: process.cwd(),
    detached: true,
    stdio: 'ignore',
    env: process.env
  });
  child.unref();
  return true;
}

export class DashboardController {
  /**
   * E-commerce dashboard (default) – sales charts, short tables, Brains controls
   */
  public static async dashboardEcommerce(req: Request, res: Response): Promise<void> {
    try {
      const siteTitle = await siteSettingsService.getSiteTitle();
      const t = await i18nService.getTranslations(req);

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
      let brainsStatus = null as ReturnType<typeof readBrainsStatus>;
      let brainsRunning = false;
      if (manageBrains) {
        brainsSchedule = await readBrainsSchedule();
        brainsStatus = readBrainsStatus();
        brainsRunning = brainsLockHeld();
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
    } catch (error) {
      console.error('Error rendering e-commerce dashboard:', error);
      res.status(500).send('Internal Server Error');
    }
  }

  public static async saveBrainsSchedule(req: Request, res: Response): Promise<void> {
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
      await persistBrainsSchedule({ enabled: req.body?.enabled === '1', hour });
      res.redirect(`/admin/dashboard?range=${range}&brains=saved`);
    } catch (error) {
      console.error('Error saving Brains schedule:', error);
      res.redirect(`/admin/dashboard?range=${range}&brains=error`);
    }
  }

  public static async runBrainsSync(req: Request, res: Response): Promise<void> {
    if (!canManageBrains(req)) {
      res.status(403).send('Forbidden');
      return;
    }
    const range = dashboardRange(req.body?.range);
    const started = startBrainsProcess();
    res.redirect(`/admin/dashboard?range=${range}&brains=${started ? 'started' : 'running'}`);
  }

  public static async downloadBrainsLog(req: Request, res: Response): Promise<void> {
    if (!canManageBrains(req)) {
      res.status(403).send('Forbidden');
      return;
    }
    if (!fs.existsSync(BRAINS_LOG_PATH)) {
      res.status(404).send('No Brains log yet');
      return;
    }
    res.download(BRAINS_LOG_PATH, 'brains-sync.log');
  }

  public static async dashboardLogs(req: Request, res: Response): Promise<void> {
    try {
      const siteTitle = await siteSettingsService.getSiteTitle();
      const t = await i18nService.getTranslations(req);
      res.render('dashboard/logs', {
        title: 'Logs',
        pageTitle: typeof t !== 'undefined' ? t('dashboard.logs') : 'Logs',
        pageSubtitle: typeof t !== 'undefined' ? t('dashboard.brainsLogTitle') : 'Brains sync log',
        siteTitle,
        t,
        dashboardView: 'logs',
        canManageBrains: true,
        brainsStatus: readBrainsStatus(),
        brainsRunning: brainsLockHeld(),
        brainsLog: readBrainsLogLines(500)
      });
    } catch (error) {
      console.error('Error rendering logs:', error);
      res.status(500).send('Internal Server Error');
    }
  }

  /**
   * CMS dashboard (secondary) – pages, menus, quick actions
   */
  public static async dashboardCms(req: Request, res: Response): Promise<void> {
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
    } catch (error) {
      console.error('Error rendering CMS dashboard:', error);
      res.status(500).send('Internal Server Error');
    }
  }

  /**
   * Get dashboard data for AJAX requests
   */
  public static async dashboardData(req: Request, res: Response): Promise<void> {
    try {
      // Get recent pages (last 5)
      const allPages = await pagesService.getAllPages();
      const recentPages = allPages.slice(0, 5);
      
      // Get statistics
      const totalPages = allPages.length;
      const publishedPages = allPages.filter(page => page.status === 'published').length;
      const draftPages = allPages.filter(page => page.status === 'draft').length;
      
      // Get menu statistics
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
    } catch (error) {
      console.error('Error getting dashboard data:', error);
      res.status(500).json({
        success: false,
        error: 'Failed to get dashboard data'
      });
    }
  }
}

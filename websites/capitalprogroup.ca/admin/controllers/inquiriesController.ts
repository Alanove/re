import { Request, Response } from 'express';
import { AdminMenuService } from '../services/adminMenuService';
import { InquiriesService } from '../services/inquiriesService';
import { SiteSettingsService } from '../services/siteSettingsService';

const inquiriesService = InquiriesService.getInstance();
const menuService = AdminMenuService.getInstance();
const siteSettingsService = SiteSettingsService.getInstance();

export class InquiriesController {
  public static async list(_req: Request, res: Response): Promise<void> {
    menuService.setActiveMenuItem('/admin/inquiries');
    const items = inquiriesService.list();
    res.render('inquiries/list', {
      title: 'Inquiries',
      pageTitle: 'Inquiries',
      pageSubtitle: 'Messages sent from the contact and careers forms',
      items,
      unread: items.filter((item) => !item.read).length,
      siteTitle: siteSettingsService.getSiteTitle()
    });
  }

  public static async show(req: Request, res: Response): Promise<void> {
    const inquiry = inquiriesService.get(String(req.params['id'] || ''));
    if (!inquiry) {
      res.redirect('/admin/inquiries');
      return;
    }
    menuService.setActiveMenuItem('/admin/inquiries');
    res.render('inquiries/show', {
      title: `Inquiry from ${inquiry.name}`,
      pageTitle: `Inquiry from ${inquiry.name}`,
      pageSubtitle: inquiry.type === 'careers' ? 'Careers application' : 'Contact form',
      inquiry,
      siteTitle: siteSettingsService.getSiteTitle()
    });
  }

  public static async remove(req: Request, res: Response): Promise<void> {
    const removed = inquiriesService.remove(String(req.params['id'] || ''));
    if (!removed) {
      res.status(404).json({ success: false, message: 'Inquiry not found.' });
      return;
    }
    res.json({ success: true });
  }
}

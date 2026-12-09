import type { Submission } from '../domain/models.js';
import { blogService } from './blogService.js';
import { contactService } from './contactService.js';
import { pagesService } from './pagesService.js';
import { portfolioService } from './portfolioService.js';
import { usersService } from './usersService.js';

export interface DashboardSummary {
  pages: { total: number; published: number; drafts: number };
  blog: { posts: number; published: number; drafts: number };
  portfolio: { sites: number; published: number };
  users: number;
  inquiries: { total: number; unread: number; latest: Submission[] };
}

export class DashboardService {
  public async summary(): Promise<DashboardSummary> {
    const [pages, posts, sites, users, inquiries] = await Promise.all([
      pagesService.getFlatList(),
      blogService.listPosts(),
      portfolioService.listSites(),
      usersService.list(),
      contactService.list()
    ]);
    return {
      pages: {
        total: pages.length,
        published: pages.filter((p) => p.status === 'published').length,
        drafts: pages.filter((p) => p.status === 'draft').length
      },
      blog: {
        posts: posts.length,
        published: posts.filter((p) => p.status === 'published').length,
        drafts: posts.filter((p) => p.status === 'draft').length
      },
      portfolio: {
        sites: sites.length,
        published: sites.filter((s) => s.status === 'published').length
      },
      users: users.length,
      inquiries: {
        total: inquiries.length,
        unread: inquiries.filter((item) => !item.read).length,
        latest: inquiries.slice(0, 5)
      }
    };
  }
}

export const dashboardService = new DashboardService();
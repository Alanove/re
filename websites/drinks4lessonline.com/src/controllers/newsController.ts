import { Request, Response } from 'express';
import { PagesService as AdminPagesService } from '../../admin/services/pagesService';

const adminPagesService = AdminPagesService.getInstance();

export class NewsController {
  /**
   * Render Drinks4Less Blog listing page (/blog)
   */
  public static async list(req: Request, res: Response): Promise<void> {
    try {
      const page = Math.max(1, parseInt(req.query.page as string, 10) || 1);
      const itemsPerPage = 12;

      const result = await adminPagesService.getPagesWithPagination({
        page,
        itemsPerPage,
        status: 'published',
        tag: 'blog'
      });

      const totalPages = Math.ceil(result.total / itemsPerPage);
      (res.locals as any).selected = 'blog';
      (res.locals as any).pageTitle = 'Blog';
      (res.locals as any).pageDescription = 'Guides, tips, and insights on spirits, cigars, shisha, and beverages from Drinks4Less Lebanon.';

      res.render('blog/list', {
        articles: result.pages || [],
        currentPage: page,
        totalPages,
        totalArticles: result.total,
        hasNextPage: page < totalPages,
        hasPrevPage: page > 1
      });
    } catch (error) {
      console.error('Error rendering blog listing:', error);
      res.status(500).send('Internal Server Error');
    }
  }

  /**
   * Render single Drinks4Less Blog article (/blog/:slug)
   */
  public static async article(req: Request, res: Response): Promise<void> {
    try {
      const slug = req.params.slug;
      const article = await adminPagesService.getPageBySlug(slug);

      if (!article || article.status !== 'published') {
        res.status(404).render('404');
        return;
      }

      const hasBlogTag =
        Array.isArray(article.tags) &&
        article.tags.some((tag: any) => tag.slug === 'blog' || tag.slug === 'news');

      if (!hasBlogTag) {
        res.status(404).render('404');
        return;
      }

      const relatedResult = await adminPagesService.getPagesWithPagination({
        page: 1,
        itemsPerPage: 4,
        status: 'published',
        tag: 'blog'
      });
      const relatedArticles = (relatedResult.pages || [])
        .filter((a: any) => a.id !== article.id)
        .slice(0, 3);

      const pagePhotos = await adminPagesService.getPagePhotos(article.id);

      (res.locals as any).selected = `blog-${article.slug}`;
      (res.locals as any).pageTitle = article.title;
      (res.locals as any).pageImage = article.pageImage || '';
      (res.locals as any).pageDescription = article.metaDescription || article.description || '';

      res.render('blog/article', {
        article,
        relatedArticles,
        pagePhotos: pagePhotos || []
      });
    } catch (error) {
      console.error('Error rendering blog article:', error);
      res.status(500).send('Internal Server Error');
    }
  }
}

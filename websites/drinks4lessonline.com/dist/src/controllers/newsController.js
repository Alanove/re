"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.NewsController = void 0;
const pagesService_1 = require("../../admin/services/pagesService");
const adminPagesService = pagesService_1.PagesService.getInstance();
class NewsController {
    static async list(req, res) {
        try {
            const page = Math.max(1, parseInt(req.query.page, 10) || 1);
            const itemsPerPage = 12;
            const result = await adminPagesService.getPagesWithPagination({
                page,
                itemsPerPage,
                status: 'published',
                tag: 'blog'
            });
            const totalPages = Math.ceil(result.total / itemsPerPage);
            res.locals.selected = 'blog';
            res.locals.pageTitle = 'Blog';
            res.locals.pageDescription = 'Guides, tips, and insights on spirits, cigars, shisha, and beverages from Drinks4Less Lebanon.';
            res.render('blog/list', {
                articles: result.pages || [],
                currentPage: page,
                totalPages,
                totalArticles: result.total,
                hasNextPage: page < totalPages,
                hasPrevPage: page > 1
            });
        }
        catch (error) {
            console.error('Error rendering blog listing:', error);
            res.status(500).send('Internal Server Error');
        }
    }
    static async article(req, res) {
        try {
            const slug = req.params.slug;
            const article = await adminPagesService.getPageBySlug(slug);
            if (!article || article.status !== 'published') {
                res.status(404).render('404');
                return;
            }
            const hasBlogTag = Array.isArray(article.tags) &&
                article.tags.some((tag) => tag.slug === 'blog' || tag.slug === 'news');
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
                .filter((a) => a.id !== article.id)
                .slice(0, 3);
            const pagePhotos = await adminPagesService.getPagePhotos(article.id);
            res.locals.selected = `blog-${article.slug}`;
            res.locals.pageTitle = article.title;
            res.locals.pageImage = article.pageImage || '';
            res.locals.pageDescription = article.metaDescription || article.description || '';
            res.render('blog/article', {
                article,
                relatedArticles,
                pagePhotos: pagePhotos || []
            });
        }
        catch (error) {
            console.error('Error rendering blog article:', error);
            res.status(500).send('Internal Server Error');
        }
    }
}
exports.NewsController = NewsController;
//# sourceMappingURL=newsController.js.map
"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.ReviewsController = void 0;
const reviewService_1 = __importDefault(require("../../src/services/reviewService"));
const database_1 = require("../../src/config/database");
class ReviewsController {
    static async list(req, res) {
        try {
            const product_id = req.query.product_id ? parseInt(req.query.product_id, 10) : undefined;
            const customer_id = req.query.customer_id ? parseInt(req.query.customer_id, 10) : undefined;
            const product_name = req.query.product_name || undefined;
            const filters = {};
            if (product_id !== undefined)
                filters.product_id = product_id;
            if (customer_id !== undefined)
                filters.customer_id = customer_id;
            if (product_name !== undefined)
                filters.product_name = product_name;
            const reviews = await reviewService_1.default.getAllReviews(filters);
            let orderReviews = [];
            try {
                const [rows] = await database_1.db.query(`SELECT r.id, r.order_id, r.rating, r.message, r.created_at,
                  o.order_number, o.customer_email
           FROM order_reviews r
           LEFT JOIN orders o ON o.id = r.order_id
           ORDER BY r.created_at DESC
           LIMIT 100`);
                orderReviews = Array.isArray(rows) ? rows : [];
            }
            catch {
                orderReviews = [];
            }
            const csrfToken = res.locals.csrfToken || '';
            const t = res.locals.t;
            res.render('reviews/reviews', {
                reviews,
                orderReviews,
                filters: { product_id, customer_id, product_name },
                csrfToken,
                title: t ? t('reviews.title') : 'Reviews & Order Feedback'
            });
        }
        catch (error) {
            console.error('Reviews list error:', error);
            res.status(500).send('Internal Server Error');
        }
    }
    static async approve(req, res) {
        try {
            const id = parseInt(req.params.id, 10);
            await database_1.db.query('UPDATE product_reviews SET is_approved = 1 WHERE id = ?', [id]);
            res.redirect('/admin/reviews?success=Review+approved');
        }
        catch (error) {
            console.error('Approve review error:', error);
            res.redirect('/admin/reviews?error=Failed+to+approve');
        }
    }
    static async reject(req, res) {
        try {
            const id = parseInt(req.params.id, 10);
            await database_1.db.query('UPDATE product_reviews SET is_approved = 0 WHERE id = ?', [id]);
            res.redirect('/admin/reviews?success=Review+unpublished');
        }
        catch (error) {
            console.error('Reject review error:', error);
            res.redirect('/admin/reviews?error=Failed+to+unpublish');
        }
    }
    static async remove(req, res) {
        try {
            const id = parseInt(req.params.id, 10);
            await database_1.db.query('DELETE FROM product_reviews WHERE id = ?', [id]);
            res.redirect('/admin/reviews?success=Review+deleted');
        }
        catch (error) {
            console.error('Delete review error:', error);
            res.redirect('/admin/reviews?error=Failed+to+delete');
        }
    }
}
exports.ReviewsController = ReviewsController;
//# sourceMappingURL=reviewsController.js.map
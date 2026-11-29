"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.captchaChallengeRateLimit = captchaChallengeRateLimit;
const hits = new Map();
function captchaChallengeRateLimit(req, res, next) {
    const now = Date.now();
    const ip = req.ip || 'unknown';
    const entry = hits.get(ip);
    if (!entry || entry.reset < now) {
        hits.set(ip, { count: 1, reset: now + 60000 });
        next();
        return;
    }
    entry.count += 1;
    if (entry.count > 30) {
        res.status(429).json({ error: 'Too many verification requests. Please wait a minute and try again.' });
        return;
    }
    next();
}
//# sourceMappingURL=captchaRateLimit.js.map
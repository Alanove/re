"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.MemoryReplayStore = exports.CAPTCHA_MAX_PAYLOAD_LENGTH = exports.CAPTCHA_MIN_SECRET_LENGTH = exports.CAPTCHA_DEFAULT_TTL_MS = exports.CAPTCHA_DEFAULT_MAX_NUMBER = exports.CAPTCHA_ALGORITHM = void 0;
exports.isValidScope = isValidScope;
exports.assertCaptchaSecret = assertCaptchaSecret;
exports.createChallenge = createChallenge;
exports.decodeCaptchaPayload = decodeCaptchaPayload;
exports.encodeCaptchaPayload = encodeCaptchaPayload;
exports.verifyCaptcha = verifyCaptcha;
const node_crypto_1 = require("node:crypto");
exports.CAPTCHA_ALGORITHM = 'SHA-256';
exports.CAPTCHA_DEFAULT_MAX_NUMBER = 100000;
exports.CAPTCHA_DEFAULT_TTL_MS = 10 * 60000;
exports.CAPTCHA_MIN_SECRET_LENGTH = 32;
exports.CAPTCHA_MAX_PAYLOAD_LENGTH = 2000;
const SCOPE_PATTERN = /^[a-z0-9][a-z0-9-]{0,39}$/;
const HEX_PATTERN = /^[a-f0-9]+$/;
function isValidScope(scope) {
    return SCOPE_PATTERN.test(scope);
}
function assertCaptchaSecret(secret) {
    if (typeof secret !== 'string' || secret.length < exports.CAPTCHA_MIN_SECRET_LENGTH) {
        throw new Error(`Captcha secret must be at least ${exports.CAPTCHA_MIN_SECRET_LENGTH} characters.`);
    }
}
function sha256Hex(value) {
    return (0, node_crypto_1.createHash)('sha256').update(value, 'utf8').digest('hex');
}
function sign(secret, challenge) {
    return (0, node_crypto_1.createHmac)('sha256', secret).update(challenge, 'utf8').digest('hex');
}
function safeEqualHex(a, b) {
    if (a.length !== b.length || !HEX_PATTERN.test(a) || !HEX_PATTERN.test(b)) {
        return false;
    }
    return (0, node_crypto_1.timingSafeEqual)(Buffer.from(a, 'hex'), Buffer.from(b, 'hex'));
}
function buildSalt(scope, expiresAt) {
    return `${(0, node_crypto_1.randomBytes)(12).toString('hex')}.${expiresAt.toString(36)}.${scope}`;
}
function parseSalt(salt) {
    const parts = salt.split('.');
    if (parts.length !== 3) {
        return null;
    }
    const [nonce, expiry, scope] = parts;
    if (!/^[a-f0-9]{24}$/.test(nonce) || !/^[a-z0-9]{1,12}$/.test(expiry) || !isValidScope(scope)) {
        return null;
    }
    const expiresAt = parseInt(expiry, 36);
    return Number.isSafeInteger(expiresAt) ? { expiresAt, scope } : null;
}
function createChallenge(options) {
    assertCaptchaSecret(options.secret);
    if (!isValidScope(options.scope)) {
        throw new Error(`Invalid captcha scope "${options.scope}".`);
    }
    const maxNumber = Math.floor(options.maxNumber ?? exports.CAPTCHA_DEFAULT_MAX_NUMBER);
    if (!Number.isSafeInteger(maxNumber) || maxNumber < 1000 || maxNumber > 10000000) {
        throw new Error('Captcha maxNumber must be between 1000 and 10000000.');
    }
    const ttlMs = Math.floor(options.ttlMs ?? exports.CAPTCHA_DEFAULT_TTL_MS);
    if (!Number.isSafeInteger(ttlMs) || ttlMs < 1000 || ttlMs > 24 * 60 * 60000) {
        throw new Error('Captcha ttlMs must be between 1 second and 24 hours.');
    }
    const now = options.now ?? Date.now();
    const salt = buildSalt(options.scope, now + ttlMs);
    const challenge = sha256Hex(`${salt}${(0, node_crypto_1.randomInt)(0, maxNumber + 1)}`);
    return { algorithm: exports.CAPTCHA_ALGORITHM, challenge, maxNumber, salt, signature: sign(options.secret, challenge) };
}
function decodeCaptchaPayload(token) {
    if (typeof token !== 'string' || token.length === 0 || token.length > exports.CAPTCHA_MAX_PAYLOAD_LENGTH) {
        return null;
    }
    let parsed;
    try {
        parsed = JSON.parse(Buffer.from(token, 'base64url').toString('utf8'));
    }
    catch {
        return null;
    }
    if (typeof parsed !== 'object' || parsed === null) {
        return null;
    }
    const value = parsed;
    if (value.algorithm !== exports.CAPTCHA_ALGORITHM ||
        typeof value.challenge !== 'string' ||
        typeof value.salt !== 'string' ||
        typeof value.signature !== 'string' ||
        typeof value.number !== 'number' ||
        !Number.isSafeInteger(value.number) ||
        value.number < 0) {
        return null;
    }
    return {
        algorithm: exports.CAPTCHA_ALGORITHM,
        challenge: value.challenge,
        number: value.number,
        salt: value.salt,
        signature: value.signature
    };
}
function encodeCaptchaPayload(solution) {
    return Buffer.from(JSON.stringify(solution), 'utf8').toString('base64url');
}
function verifyCaptcha(token, options) {
    assertCaptchaSecret(options.secret);
    if (!token) {
        return { ok: false, reason: 'missing' };
    }
    const solution = decodeCaptchaPayload(token);
    if (!solution) {
        return { ok: false, reason: 'malformed' };
    }
    const salt = parseSalt(solution.salt);
    if (!salt || solution.challenge.length !== 64) {
        return { ok: false, reason: 'malformed' };
    }
    if (!safeEqualHex(sign(options.secret, solution.challenge), solution.signature)) {
        return { ok: false, reason: 'bad-signature' };
    }
    const now = options.now ?? Date.now();
    if (salt.expiresAt <= now) {
        return { ok: false, reason: 'expired' };
    }
    if (salt.scope !== options.scope) {
        return { ok: false, reason: 'wrong-scope' };
    }
    if (!safeEqualHex(sha256Hex(`${solution.salt}${solution.number}`), solution.challenge)) {
        return { ok: false, reason: 'wrong-answer' };
    }
    if (options.replayStore && !options.replayStore.claim(solution.signature, salt.expiresAt, now)) {
        return { ok: false, reason: 'replayed' };
    }
    return { ok: true, scope: salt.scope };
}
class MemoryReplayStore {
    constructor(maxEntries = 100000) {
        this.used = new Map();
        this.maxEntries = maxEntries;
    }
    claim(key, expiresAt, now) {
        const existing = this.used.get(key);
        if (existing !== undefined && existing > now) {
            return false;
        }
        if (this.used.size >= this.maxEntries) {
            this.prune(now);
        }
        if (this.used.size >= this.maxEntries) {
            return false;
        }
        this.used.set(key, expiresAt);
        return true;
    }
    get size() {
        return this.used.size;
    }
    prune(now) {
        for (const [key, expiresAt] of this.used) {
            if (expiresAt <= now) {
                this.used.delete(key);
            }
        }
    }
}
exports.MemoryReplayStore = MemoryReplayStore;
//# sourceMappingURL=captcha.js.map
export declare const CAPTCHA_ALGORITHM = "SHA-256";
export declare const CAPTCHA_DEFAULT_MAX_NUMBER = 100000;
export declare const CAPTCHA_DEFAULT_TTL_MS: number;
export declare const CAPTCHA_MIN_SECRET_LENGTH = 32;
export declare const CAPTCHA_MAX_PAYLOAD_LENGTH = 2000;
export interface CaptchaChallenge {
    algorithm: typeof CAPTCHA_ALGORITHM;
    challenge: string;
    maxNumber: number;
    salt: string;
    signature: string;
}
export interface CaptchaSolution {
    algorithm: typeof CAPTCHA_ALGORITHM;
    challenge: string;
    number: number;
    salt: string;
    signature: string;
}
export type CaptchaFailureReason = 'missing' | 'malformed' | 'bad-signature' | 'expired' | 'wrong-scope' | 'wrong-answer' | 'replayed';
export type CaptchaVerifyResult = {
    ok: true;
    scope: string;
} | {
    ok: false;
    reason: CaptchaFailureReason;
};
export interface CreateChallengeOptions {
    secret: string;
    scope: string;
    maxNumber?: number;
    ttlMs?: number;
    now?: number;
}
export interface VerifyOptions {
    secret: string;
    scope: string;
    replayStore?: CaptchaReplayStore;
    now?: number;
}
export interface CaptchaReplayStore {
    claim(key: string, expiresAt: number, now: number): boolean;
}
export declare function isValidScope(scope: string): boolean;
export declare function assertCaptchaSecret(secret: string): void;
export declare function createChallenge(options: CreateChallengeOptions): CaptchaChallenge;
export declare function decodeCaptchaPayload(token: string): CaptchaSolution | null;
export declare function encodeCaptchaPayload(solution: CaptchaSolution): string;
export declare function verifyCaptcha(token: string | undefined | null, options: VerifyOptions): CaptchaVerifyResult;
export declare class MemoryReplayStore implements CaptchaReplayStore {
    private readonly used;
    private readonly maxEntries;
    constructor(maxEntries?: number);
    claim(key: string, expiresAt: number, now: number): boolean;
    get size(): number;
    prune(now: number): void;
}
//# sourceMappingURL=captcha.d.ts.map
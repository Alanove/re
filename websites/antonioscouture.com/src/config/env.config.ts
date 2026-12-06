import * as fs from 'fs';
import * as path from 'path';
import * as crypto from 'crypto';

/**
 * Environment Configuration
 * 
 * Centralized configuration for environment variables.
 * In production, ensure all required variables are set via environment or .env file.
 */

function computeFrontendAssetHash(): string {
  try {
    const rootCandidates = [
      path.resolve(__dirname, '../..'),
      path.resolve(__dirname, '../../..'),
    ];
    let publicDir = '';
    for (const root of rootCandidates) {
      const candidate = path.join(root, 'public');
      if (fs.existsSync(path.join(candidate, 'css', 'styles.css'))) {
        publicDir = candidate;
        break;
      }
    }
    if (!publicDir) return '';
    const hash = crypto.createHash('sha1');
    const files = [
      path.join(publicDir, 'css', 'styles.css'),
      path.join(publicDir, 'js', 'app.min.js'),
      path.join(publicDir, 'js', 'app.js'),
    ];
    let hashedAny = false;
    for (const file of files) {
      if (fs.existsSync(file)) {
        hash.update(fs.readFileSync(file));
        hashedAny = true;
      }
    }
    return hashedAny ? hash.digest('hex').slice(0, 8) : '';
  } catch {
    return '';
  }
}

function getAssetVersion(): string {
  const fromEnv = process.env.ASSET_VERSION?.trim();
  let base = fromEnv || '';
  if (!base) {
    try {
      const candidates = [
        path.join(__dirname, '../../package.json'),
        path.join(__dirname, '../../../package.json'),
      ];
      for (const pkgPath of candidates) {
        if (fs.existsSync(pkgPath)) {
          const raw = fs.readFileSync(pkgPath, 'utf8');
          const pkg = JSON.parse(raw) as { version?: string };
          if (pkg.version && String(pkg.version).trim()) {
            base = String(pkg.version).trim();
          }
          break;
        }
      }
    } catch {
      /* ignore */
    }
  }
  if (!base) base = '1';
  const contentHash = computeFrontendAssetHash();
  return contentHash ? `${base}-${contentHash}` : base;
}

export interface EnvConfig {
  nodeEnv: string;
  /**
   * True only when NODE_ENV is `development` or `testing`.
   * Dev Login bootstrap/autofill credentials exist only in this mode.
   */
  devLikeRuntime: boolean;
  port: number;
  sessionSecret: string;
  /** Bumped on deploy or when static assets change; used for ?v= cache busting */
  assetVersion: string;
  /** If true, start the server with HTTPS (requires HTTPS_KEY_PATH and HTTPS_CERT_PATH). */
  useHttps: boolean;
  /** Path to PEM private key file (required when useHttps is true). */
  httpsKeyPath?: string;
  /** Path to PEM certificate file (required when useHttps is true). */
  httpsCertPath?: string;
  cookieDomain?: string;
  captchaSecret: string;
  captchaDifficulty: number;
  /**
   * When true (NODE_ENV development or testing), startup ensures DEV_ADMIN_* exists in DB for Dev Login.
   * Set DISABLE_DEV_ADMIN_BOOTSTRAP=true to skip.
   */
  devAdminBootstrapEnabled: boolean;
  devAdminEmail: string;
  devAdminPassword: string;
  devAdminName: string;
  netcommerce: {
    merchantId: string;
    apiPassword: string;
    gatewayUrl: string;
    testMode: boolean;
    merchantName: string;
    partnerSolutionId: string;
    /** Optional: for bank Hosted Checkout Step 1 (interaction.merchant) */
    merchantEmail?: string;
    merchantPhone?: string;
    merchantLogoUrl?: string;
    merchantAddressLine1?: string;
    merchantAddressLine2?: string;
  };
}

const environment = (process.env.NODE_ENV || 'development').toLowerCase();

// Helper function to get port with validation
function getPort(): number {
  const port = process.env.PORT;
  if (environment === 'production') {
    if (!port) {
      throw new Error('PORT environment variable is required in production');
    }
    return parseInt(port, 10);
  }
  // Default ports: development=3003, testing=3004
  if (environment === 'testing') {
    return parseInt(port || '3004', 10);
  }
  return parseInt(port || '3003', 10);
}

// Helper function to get session secret with validation
function getSessionSecret(): string {
  const secret = process.env.SESSION_SECRET;
  if (environment === 'production') {
    if (!secret) {
      throw new Error('SESSION_SECRET environment variable is required in production. Generate one with: node -e "console.log(require(\'crypto\').randomBytes(32).toString(\'hex\'))"');
    }
    if (secret.length < 32) {
      throw new Error('SESSION_SECRET must be at least 32 characters long for production');
    }
    return secret;
  }
  // Default secrets for development and testing
  if (environment === 'testing') {
    return secret || 'testing-session-secret-min-32-chars-long-for-security';
  }
  return secret || 'lw-njs-cms-admin-secret-change-in-production';
}

const useHttps = process.env.USE_HTTPS === 'true' || process.env.HTTPS === 'true';
const httpsKeyPath = process.env.HTTPS_KEY_PATH || process.env.SSL_KEY_PATH || undefined;
const httpsCertPath = process.env.HTTPS_CERT_PATH || process.env.SSL_CERT_PATH || undefined;

const cookieDomain = process.env.COOKIE_DOMAIN || undefined;

const devLikeEnv =
  environment === 'development' || environment === 'testing';

/** Local/admin dev login bootstrap (never enabled in production) */
const devAdminBootstrapEnabled =
  devLikeEnv &&
  process.env.DISABLE_DEV_ADMIN_BOOTSTRAP?.toLowerCase() !== 'true' &&
  process.env.DISABLE_DEV_ADMIN_BOOTSTRAP?.toLowerCase() !== '1';

const devAdminEmailDefault = 'alanove@gmail.com';
const devAdminPasswordDefault = 'sei4aBallout';
const devAdminNameDefault = 'Dev Admin';

const devAdminEmail =
  devLikeEnv
    ? (process.env.DEV_ADMIN_EMAIL?.trim() || devAdminEmailDefault)
    : '';
const devAdminPassword =
  devLikeEnv
    ? process.env.DEV_ADMIN_PASSWORD ?? devAdminPasswordDefault
    : '';
const devAdminName =
  devLikeEnv
    ? process.env.DEV_ADMIN_NAME?.trim() || devAdminNameDefault
    : '';

function getCaptchaSecret(): string {
  const secret = process.env.CAPTCHA_SECRET || '';
  if (secret.length < 32) {
    throw new Error('CAPTCHA_SECRET must be at least 32 characters. Run: node scripts/captcha/add-secret.mjs websites/antonioscouture.com');
  }
  return secret;
}

function getCaptchaDifficulty(): number {
  const raw = process.env.CAPTCHA_DIFFICULTY;
  const value = raw ? parseInt(raw, 10) : 100_000;
  if (!Number.isFinite(value) || value < 1_000 || value > 10_000_000) {
    return 100_000;
  }
  return value;
}

// Build config object from environment variables
export const envConfig: EnvConfig = {
  nodeEnv: environment,
  devLikeRuntime: devLikeEnv,
  port: getPort(),
  sessionSecret: getSessionSecret(),
  assetVersion: getAssetVersion(),
  useHttps,
  ...(httpsKeyPath && httpsKeyPath.trim() !== '' && { httpsKeyPath }),
  ...(httpsCertPath && httpsCertPath.trim() !== '' && { httpsCertPath }),
  ...(cookieDomain && cookieDomain.trim() !== '' && { cookieDomain }),
  captchaSecret: getCaptchaSecret(),
  captchaDifficulty: getCaptchaDifficulty(),
  devAdminBootstrapEnabled,
  devAdminEmail,
  devAdminPassword,
  devAdminName,
  netcommerce: {
    merchantId: process.env.NETCOMMERCE_MERCHANT_ID || '',
    apiPassword: process.env.NETCOMMERCE_API_PASSWORD || '',
    gatewayUrl: process.env.NETCOMMERCE_GATEWAY_URL || 'https://test-creditlibanais-netcommerce.gateway.mastercard.com/api/rest/version/70',
    testMode: process.env.NETCOMMERCE_TEST_MODE === 'true',
    merchantName: process.env.NETCOMMERCE_MERCHANT_NAME || '',
    partnerSolutionId: process.env.NETCOMMERCE_PARTNER_SOLUTION_ID || '',
    /** Optional: for bank Hosted Checkout Step 1 payload (interaction.merchant) */
    merchantEmail: process.env.NETCOMMERCE_MERCHANT_EMAIL || '',
    merchantPhone: process.env.NETCOMMERCE_MERCHANT_PHONE || '',
    merchantLogoUrl: process.env.NETCOMMERCE_MERCHANT_LOGO_URL || '',
    merchantAddressLine1: process.env.NETCOMMERCE_MERCHANT_ADDRESS_LINE1 || '',
    merchantAddressLine2: process.env.NETCOMMERCE_MERCHANT_ADDRESS_LINE2 || ''
  }
};

export default envConfig;
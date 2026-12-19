import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
export const REPO_ROOT = path.resolve(__dirname, '..', '..');
export const VAULT_PATH = path.join(REPO_ROOT, 'docs', 'site-secrets.vault');
export const PLAIN_PATH = path.join(REPO_ROOT, 'docs', 'site-secrets.json');
export const WEBSITES_DIR = path.join(REPO_ROOT, 'websites');

const SCRYPT_N = 16384;
const SCRYPT_R = 8;
const SCRYPT_P = 1;
const KEY_LEN = 32;
const SALT_LEN = 16;
const IV_LEN = 12;

export function deriveKey(passphrase, salt) {
  return crypto.scryptSync(passphrase, salt, KEY_LEN, {
    N: SCRYPT_N,
    r: SCRYPT_R,
    p: SCRYPT_P,
  });
}

export function encryptJson(payload, passphrase) {
  const salt = crypto.randomBytes(SALT_LEN);
  const iv = crypto.randomBytes(IV_LEN);
  const key = deriveKey(passphrase, salt);
  const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
  const plaintext = Buffer.from(`${JSON.stringify(payload, null, 2)}\n`, 'utf8');
  const encrypted = Buffer.concat([cipher.update(plaintext), cipher.final()]);
  const tag = cipher.getAuthTag();
  return {
    v: 1,
    alg: 'aes-256-gcm',
    kdf: 'scrypt',
    kdfParams: { N: SCRYPT_N, r: SCRYPT_R, p: SCRYPT_P, dkLen: KEY_LEN },
    salt: salt.toString('base64'),
    iv: iv.toString('base64'),
    tag: tag.toString('base64'),
    ciphertext: encrypted.toString('base64'),
  };
}

export function decryptEnvelope(envelope, passphrase) {
  if (!envelope || envelope.v !== 1 || envelope.alg !== 'aes-256-gcm') {
    throw new Error('Unsupported vault format.');
  }
  const salt = Buffer.from(envelope.salt, 'base64');
  const iv = Buffer.from(envelope.iv, 'base64');
  const tag = Buffer.from(envelope.tag, 'base64');
  const ciphertext = Buffer.from(envelope.ciphertext, 'base64');
  const key = deriveKey(passphrase, salt);
  const decipher = crypto.createDecipheriv('aes-256-gcm', key, iv);
  decipher.setAuthTag(tag);
  try {
    const plaintext = Buffer.concat([decipher.update(ciphertext), decipher.final()]).toString('utf8');
    return JSON.parse(plaintext);
  } catch {
    throw new Error('Wrong passphrase or vault file is corrupt.');
  }
}

function readEnvFile(filePath) {
  if (!fs.existsSync(filePath)) return {};
  const out = {};
  for (const raw of fs.readFileSync(filePath, 'utf8').split(/\r?\n/)) {
    const line = raw.trim();
    if (!line || line.startsWith('#')) continue;
    const m = line.match(/^(?:export\s+)?([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)$/);
    if (!m) continue;
    let value = m[2].trim();
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }
    out[m[1]] = value;
  }
  return out;
}

function publicBaseUrl(site, env) {
  return env.PUBLIC_BASE_URL || env.APP_URL || env.SITE_URL || `https://${site}`;
}

function mergeSiteEnv(dir) {
  const envs = {};
  for (const f of ['.env', '.env.production', '.env.development', '.env.testing']) {
    Object.assign(envs, readEnvFile(path.join(dir, f)));
  }
  return envs;
}

function crackUsersJson(dir) {
  const uj = path.join(dir, 'data/users.json');
  if (!fs.existsSync(uj)) return null;
  let list;
  try {
    const data = JSON.parse(fs.readFileSync(uj, 'utf8'));
    list = Array.isArray(data) ? data : data.users || [];
  } catch {
    return null;
  }
  const passwords = [
    'admin123',
    'admin',
    'password',
    '123456',
    'admin@admin.com',
    'DevAdmin2026!',
    'sei4aBallout',
    'manager123',
    'editor123',
  ];
  for (const user of list) {
    if (!user?.email || !user?.password || !user?.salt) continue;
    if (user.status && user.status !== 'Active') continue;
    for (const pw of passwords) {
      const hash = crypto.createHash('sha256').update(pw + user.salt).digest('hex');
      if (hash === user.password) {
        return { email: user.email, password: pw, notes: 'users.json (verified hash)' };
      }
    }
  }
  return null;
}

function readDevLoginFromViews(dir) {
  const login = path.join(dir, 'admin/views/auth/login.ejs');
  if (!fs.existsSync(login)) return null;
  const t = fs.readFileSync(login, 'utf8');
  const email = (t.match(/emailInput\.value\s*=\s*'([^']+)'/) || [])[1];
  const password = (t.match(/passwordInput\.value\s*=\s*'([^']+)'/) || [])[1];
  if (email && password) {
    return { email, password, notes: 'dev login autofill in login.ejs' };
  }
  return null;
}

function readCodeDefaults(dir) {
  for (const rel of ['admin/controllers/adminController.ts', 'src/config/env.config.ts']) {
    const p = path.join(dir, rel);
    if (!fs.existsSync(p)) continue;
    const t = fs.readFileSync(p, 'utf8');
    const email =
      (t.match(/devLoginEmail:[^\n]*\|\|\s*'([^']+)'/) || [])[1] ||
      (t.match(/devAdminEmailDefault\s*=\s*'([^']+)'/) || [])[1];
    const password =
      (t.match(/devLoginPassword:[^\n]*\|\|\s*'([^']+)'/) || [])[1] ||
      (t.match(/devAdminPasswordDefault\s*=\s*'([^']+)'/) || [])[1];
    if (email && password) {
      return { email, password, notes: `code default (${rel})` };
    }
  }
  return null;
}

export function collectSitesFromDisk() {
  const sites = {};
  if (!fs.existsSync(WEBSITES_DIR)) {
    throw new Error('websites/ not found.');
  }
  for (const name of fs.readdirSync(WEBSITES_DIR).sort()) {
    const dir = path.join(WEBSITES_DIR, name);
    if (!fs.statSync(dir).isDirectory()) continue;
    if (!fs.existsSync(path.join(dir, 'package.json'))) continue;

    const env = mergeSiteEnv(dir);
    let email =
      env.ADMIN_EMAIL ||
      env.DEV_ADMIN_EMAIL ||
      env.DEV_LOGIN_EMAIL ||
      '';
    let password =
      env.ADMIN_PASSWORD ||
      env.DEV_ADMIN_PASSWORD ||
      env.DEV_LOGIN_PASSWORD ||
      '';
    let notes = '';

    if (!email || !password) {
      const cracked = crackUsersJson(dir);
      if (cracked) {
        email = email || cracked.email;
        password = password || cracked.password;
        notes = cracked.notes;
      }
    }
    if (!email || !password) {
      const view = readDevLoginFromViews(dir);
      if (view) {
        email = email || view.email;
        password = password || view.password;
        notes = view.notes;
      }
    }
    if (!email || !password) {
      const code = readCodeDefaults(dir);
      if (code) {
        email = email || code.email;
        password = password || code.password;
        notes = code.notes;
      }
    }
    if (!notes) {
      if (email && password && (env.ADMIN_EMAIL || env.ADMIN_PASSWORD)) notes = 'ADMIN_* env';
      else if (email && password && (env.DEV_ADMIN_EMAIL || env.DEV_LOGIN_EMAIL)) notes = 'DEV_* env';
      else if (!email && !password) {
        notes = fs.existsSync(path.join(dir, 'admin'))
          ? 'Admin exists but no recoverable plaintext password in repo'
          : 'No admin CMS (static / non-admin site)';
      }
    }

    const url = publicBaseUrl(name, env);
    sites[name] = {
      adminUrl: `${String(url).replace(/\/$/, '')}/admin`,
      adminEmail: email,
      adminPassword: password,
      notes,
    };
  }
  return {
    version: 1,
    updatedAt: new Date().toISOString(),
    sites,
  };
}

export function writeVault(envelope) {
  fs.mkdirSync(path.dirname(VAULT_PATH), { recursive: true });
  fs.writeFileSync(VAULT_PATH, `${JSON.stringify(envelope, null, 2)}\n`, { mode: 0o600 });
}

export function writePlain(payload) {
  fs.mkdirSync(path.dirname(PLAIN_PATH), { recursive: true });
  fs.writeFileSync(PLAIN_PATH, `${JSON.stringify(payload, null, 2)}\n`, { mode: 0o600 });
}

export function readVaultFile() {
  if (!fs.existsSync(VAULT_PATH)) {
    throw new Error('Vault file missing. Collect from sites first, then encrypt.');
  }
  return JSON.parse(fs.readFileSync(VAULT_PATH, 'utf8'));
}

export function readPlainFile() {
  if (!fs.existsSync(PLAIN_PATH)) {
    throw new Error('Plaintext file missing. Collect from sites or unlock the vault.');
  }
  return JSON.parse(fs.readFileSync(PLAIN_PATH, 'utf8'));
}

export function vaultStatus() {
  const plainExists = fs.existsSync(PLAIN_PATH);
  const vaultExists = fs.existsSync(VAULT_PATH);
  let plainCount = 0;
  let plainUpdated = null;
  if (plainExists) {
    try {
      const data = JSON.parse(fs.readFileSync(PLAIN_PATH, 'utf8'));
      plainCount = Object.keys(data.sites || {}).length;
      plainUpdated = data.updatedAt || null;
    } catch {
      plainCount = -1;
    }
  }
  return {
    plainExists,
    vaultExists,
    plainCount,
    plainUpdated,
    plainPath: path.relative(REPO_ROOT, PLAIN_PATH).replace(/\\/g, '/'),
    vaultPath: path.relative(REPO_ROOT, VAULT_PATH).replace(/\\/g, '/'),
  };
}

export function removePlain() {
  if (fs.existsSync(PLAIN_PATH)) fs.unlinkSync(PLAIN_PATH);
}

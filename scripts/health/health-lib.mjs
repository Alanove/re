/**
 * HTTPS health checks, local state, and email/Telegram alerts for every live site.
 * Secrets live only in gitignored health.local.json.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const require = createRequire(import.meta.url);

export const HEALTH_DIR = __dirname;
export const SITES_PATH = path.join(__dirname, 'sites.json');
export const STATE_PATH = path.join(__dirname, 'health-state.json');
export const LOCAL_CONFIG_PATH = path.join(__dirname, 'health.local.json');
export const EXAMPLE_CONFIG_PATH = path.join(__dirname, 'health.local.example.json');
export const LOCK_PATH = path.join(__dirname, 'health-state.json.lock');

const USER_AGENT = 'LiteWeb-HealthCheck/1.0';
const LOCK_STALE_MS = 60_000;

let checkInFlight = null;

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function readJson(filePath) {
  return JSON.parse(fs.readFileSync(filePath, 'utf8'));
}

function writeJsonAtomic(filePath, value) {
  const tmp = `${filePath}.${process.pid}.tmp`;
  fs.writeFileSync(tmp, `${JSON.stringify(value, null, 2)}\n`, 'utf8');
  try {
    fs.renameSync(tmp, filePath);
  } catch (err) {
    if (err.code !== 'EEXIST' && err.code !== 'EPERM') throw err;
    fs.copyFileSync(tmp, filePath);
    fs.unlinkSync(tmp);
  }
}

export function loadInventory() {
  const raw = readJson(SITES_PATH);
  const timeoutMs = Number(raw.timeoutMs) > 0 ? Number(raw.timeoutMs) : 10_000;
  const concurrency = Number(raw.concurrency) > 0 ? Number(raw.concurrency) : 8;
  const failThreshold = Number(raw.failThreshold) > 0 ? Number(raw.failThreshold) : 2;
  const intervalMs = Number(raw.intervalMs) > 0 ? Number(raw.intervalMs) : 300_000;
  const sites = Array.isArray(raw.sites) ? raw.sites : [];
  if (sites.length === 0) {
    throw new Error('scripts/health/sites.json has no sites.');
  }
  for (const site of sites) {
    if (!site?.id || !site?.url) {
      throw new Error('Each site in sites.json needs id and url.');
    }
  }
  return { timeoutMs, concurrency, failThreshold, intervalMs, sites };
}

export function checkUrl(baseUrl, healthPath) {
  const pathPart = healthPath && healthPath.startsWith('/') ? healthPath : '/';
  return new URL(pathPart, baseUrl).href;
}

export function siteTargets(site) {
  const extras = Array.isArray(site.extraUrls) ? site.extraUrls : [];
  return [site.url, ...extras].map((url) => ({
    url,
    href: checkUrl(url, site.healthPath || '/'),
  }));
}

function errorMessage(err) {
  if (!err) return 'Unknown error';
  if (err.name === 'TimeoutError' || err.name === 'AbortError') return 'Timed out';
  const code = err.cause?.code || err.code;
  if (code) return String(code);
  return err.cause?.message || err.message || String(err);
}

export async function probeUrl(href, timeoutMs) {
  const started = Date.now();
  try {
    const res = await fetch(href, {
      method: 'GET',
      redirect: 'manual',
      signal: AbortSignal.timeout(timeoutMs),
      headers: { 'User-Agent': USER_AGENT, Accept: '*/*' },
    });
    const ms = Date.now() - started;
    const up = res.status >= 200 && res.status < 400;
    return {
      href,
      up,
      status: res.status,
      ms,
      error: up ? null : `HTTP ${res.status}`,
    };
  } catch (err) {
    return {
      href,
      up: false,
      status: null,
      ms: Date.now() - started,
      error: errorMessage(err),
    };
  }
}

async function mapPool(items, limit, worker) {
  const results = new Array(items.length);
  let next = 0;
  async function run() {
    while (next < items.length) {
      const index = next;
      next += 1;
      results[index] = await worker(items[index], index);
    }
  }
  const n = Math.max(1, Math.min(limit, items.length));
  await Promise.all(Array.from({ length: n }, () => run()));
  return results;
}

export function loadState() {
  if (!fs.existsSync(STATE_PATH)) {
    return { checkedAt: null, sites: {} };
  }
  try {
    const raw = readJson(STATE_PATH);
    return {
      checkedAt: raw.checkedAt || null,
      sites: raw.sites && typeof raw.sites === 'object' ? raw.sites : {},
    };
  } catch {
    return { checkedAt: null, sites: {} };
  }
}

export function saveState(state) {
  writeJsonAtomic(STATE_PATH, state);
}

export function loadLocalConfig() {
  if (!fs.existsSync(LOCAL_CONFIG_PATH)) {
    return null;
  }
  try {
    return readJson(LOCAL_CONFIG_PATH);
  } catch (err) {
    throw new Error(`Could not read health.local.json: ${err.message}`);
  }
}

export function alertConfigStatus(config = loadLocalConfig()) {
  if (!config) {
    return {
      configured: false,
      email: false,
      telegram: false,
      reason: 'Copy health.local.example.json to health.local.json and fill SMTP and Telegram.',
    };
  }
  const smtp = config.smtp || {};
  const telegram = config.telegram || {};
  const email = Boolean(
    String(config.alertEmail || '').trim() &&
      String(smtp.host || '').trim() &&
      String(smtp.from || '').trim()
  );
  const telegramOk = Boolean(String(telegram.botToken || '').trim() && String(telegram.chatId || '').trim());
  return {
    configured: email || telegramOk,
    email,
    telegram: telegramOk,
    reason: email || telegramOk ? null : 'health.local.json is present but email and Telegram are incomplete.',
  };
}

async function acquireLock() {
  const started = Date.now();
  while (Date.now() - started < 45_000) {
    try {
      const fd = fs.openSync(LOCK_PATH, 'wx');
      fs.writeFileSync(fd, `${process.pid}\n${Date.now()}\n`);
      fs.closeSync(fd);
      return;
    } catch (err) {
      if (err.code !== 'EEXIST') throw err;
      try {
        const age = Date.now() - fs.statSync(LOCK_PATH).mtimeMs;
        if (age > LOCK_STALE_MS) fs.unlinkSync(LOCK_PATH);
      } catch {
        // Another process released the lock.
      }
      await sleep(150);
    }
  }
  throw new Error('Timed out waiting for the health-check lock.');
}

function releaseLock() {
  try {
    fs.unlinkSync(LOCK_PATH);
  } catch {
    // Already gone.
  }
}

function summarizeProbe(site, probes) {
  const failed = probes.filter((p) => !p.up);
  const slowest = probes.reduce((max, p) => Math.max(max, p.ms || 0), 0);
  const primary = probes[0];
  if (failed.length === 0) {
    return {
      id: site.id,
      name: site.name || site.id,
      url: site.url,
      href: primary.href,
      extraUrls: site.extraUrls || [],
      up: true,
      status: primary.status,
      ms: slowest,
      error: null,
      probes,
    };
  }
  const first = failed[0];
  return {
    id: site.id,
    name: site.name || site.id,
    url: site.url,
    href: first.href,
    extraUrls: site.extraUrls || [],
    up: false,
    status: first.status,
    ms: slowest,
    error: failed.map((p) => `${p.href}: ${p.error}`).join('; '),
    probes,
  };
}

function applyTransitions(inventory, previous, results, checkedAt) {
  const nextSites = {};
  const alerts = [];
  for (const result of results) {
    const prev = previous.sites[result.id] || {};
    const consecutiveFails = result.up ? 0 : (Number(prev.consecutiveFails) || 0) + 1;
    let alertedDown = Boolean(prev.alertedDown);
    if (result.up) {
      if (alertedDown) {
        alerts.push({
          kind: 'up',
          id: result.id,
          name: result.name,
          url: result.url,
          status: result.status,
          ms: result.ms,
        });
      }
      alertedDown = false;
    } else if (consecutiveFails >= inventory.failThreshold && !alertedDown) {
      alerts.push({
        kind: 'down',
        id: result.id,
        name: result.name,
        url: result.url,
        status: result.status,
        error: result.error,
        consecutiveFails,
      });
      alertedDown = true;
    }
    nextSites[result.id] = {
      name: result.name,
      url: result.url,
      href: result.href,
      extraUrls: result.extraUrls,
      up: result.up,
      status: result.status,
      ms: result.ms,
      error: result.error,
      checkedAt,
      consecutiveFails,
      alertedDown,
      probes: result.probes,
    };
  }
  return { state: { checkedAt, sites: nextSites }, alerts };
}

function formatAlertText(alerts) {
  const down = alerts.filter((a) => a.kind === 'down');
  const up = alerts.filter((a) => a.kind === 'up');
  const lines = [];
  if (down.length) {
    lines.push(`${down.length} site${down.length === 1 ? '' : 's'} down:`);
    for (const item of down) {
      lines.push(`- ${item.name} (${item.url}) ${item.error || ''}`.trim());
    }
  }
  if (up.length) {
    if (lines.length) lines.push('');
    lines.push(`${up.length} site${up.length === 1 ? '' : 's'} recovered:`);
    for (const item of up) {
      lines.push(`- ${item.name} (${item.url}) HTTP ${item.status} in ${item.ms}ms`);
    }
  }
  return lines.join('\n');
}

function loadNodemailer() {
  try {
    return require('nodemailer');
  } catch (err) {
    throw new Error(
      `nodemailer is missing. Run npm install in scripts/health. (${err.message})`
    );
  }
}

export async function sendEmailAlert(config, subject, text) {
  const smtp = config.smtp || {};
  const to = String(config.alertEmail || '').trim();
  const host = String(smtp.host || '').trim();
  const from = String(smtp.from || '').trim();
  if (!to || !host || !from) {
    throw new Error('Email alerts need alertEmail, smtp.host and smtp.from in health.local.json.');
  }
  const nodemailer = loadNodemailer();
  const transporter = nodemailer.createTransport({
    host,
    port: Number(smtp.port) || 587,
    secure: Boolean(smtp.secure),
    auth: smtp.user
      ? { user: String(smtp.user), pass: String(smtp.pass || '') }
      : undefined,
  });
  await transporter.sendMail({ from, to, subject, text });
}

export async function sendTelegramAlert(config, text) {
  const token = String(config.telegram?.botToken || '').trim();
  const chatId = String(config.telegram?.chatId || '').trim();
  if (!token || !chatId) {
    throw new Error('Telegram alerts need telegram.botToken and telegram.chatId in health.local.json.');
  }
  const res = await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ chat_id: chatId, text }),
    signal: AbortSignal.timeout(15_000),
  });
  const body = await res.json().catch(() => ({}));
  if (!res.ok || body.ok === false) {
    throw new Error(body.description || `Telegram HTTP ${res.status}`);
  }
}

export async function deliverAlerts(alerts, config = loadLocalConfig()) {
  if (!alerts.length) return { sent: [], errors: [] };
  const status = alertConfigStatus(config);
  if (!status.configured) {
    return { sent: [], errors: [status.reason] };
  }
  const subjectDown = alerts.some((a) => a.kind === 'down');
  const subject = subjectDown
    ? `Site down: ${alerts.filter((a) => a.kind === 'down').map((a) => a.id).join(', ')}`
    : `Site recovered: ${alerts.filter((a) => a.kind === 'up').map((a) => a.id).join(', ')}`;
  const text = formatAlertText(alerts);
  const sent = [];
  const errors = [];
  if (status.email) {
    try {
      await sendEmailAlert(config, subject, text);
      sent.push('email');
    } catch (err) {
      errors.push(`email: ${err.message}`);
    }
  }
  if (status.telegram) {
    try {
      await sendTelegramAlert(config, `${subject}\n\n${text}`);
      sent.push('telegram');
    } catch (err) {
      errors.push(`telegram: ${err.message}`);
    }
  }
  return { sent, errors };
}

export async function sendTestEmail() {
  const config = loadLocalConfig();
  if (!config) throw new Error('Create scripts/health/health.local.json first.');
  await sendEmailAlert(
    config,
    'LiteWeb health check: test email',
    'This is a test alert from the laptop site health monitor. If you received it, email alerts are working.'
  );
}

export async function sendTestTelegram() {
  const config = loadLocalConfig();
  if (!config) throw new Error('Create scripts/health/health.local.json first.');
  await sendTelegramAlert(
    config,
    'LiteWeb health check: test Telegram message. If you received this, Telegram alerts are working.'
  );
}

async function runCheckUnlocked({ notify = true } = {}) {
  const inventory = loadInventory();
  const previous = loadState();
  const jobs = [];
  for (const site of inventory.sites) {
    for (const target of siteTargets(site)) {
      jobs.push({ site, target });
    }
  }
  const probes = await mapPool(jobs, inventory.concurrency, async (job) => {
    const probe = await probeUrl(job.target.href, inventory.timeoutMs);
    return { siteId: job.site.id, probe };
  });
  const bySite = new Map();
  for (const site of inventory.sites) bySite.set(site.id, []);
  for (const item of probes) bySite.get(item.siteId).push(item.probe);

  const results = inventory.sites.map((site) => summarizeProbe(site, bySite.get(site.id)));
  const checkedAt = new Date().toISOString();
  const { state, alerts } = applyTransitions(inventory, previous, results, checkedAt);
  saveState(state);

  let delivery = { sent: [], errors: [] };
  if (notify && alerts.length) {
    delivery = await deliverAlerts(alerts);
    if (!delivery.sent.length) {
      for (const alert of alerts) {
        const row = state.sites[alert.id];
        if (!row) continue;
        if (alert.kind === 'down') row.alertedDown = false;
        if (alert.kind === 'up') row.alertedDown = true;
      }
      saveState(state);
    }
  }

  const upCount = results.filter((r) => r.up).length;
  return {
    checkedAt,
    total: results.length,
    upCount,
    downCount: results.length - upCount,
    results,
    alerts,
    delivery,
    alertsConfig: alertConfigStatus(),
    state,
  };
}

export async function runCheck(options = {}) {
  if (checkInFlight) return checkInFlight;
  checkInFlight = (async () => {
    await acquireLock();
    try {
      return await runCheckUnlocked(options);
    } finally {
      releaseLock();
    }
  })();
  try {
    return await checkInFlight;
  } finally {
    checkInFlight = null;
  }
}

export function snapshot() {
  const inventory = loadInventory();
  const state = loadState();
  const results = inventory.sites.map((site) => {
    const row = state.sites[site.id];
    if (!row) {
      return {
        id: site.id,
        name: site.name || site.id,
        url: site.url,
        extraUrls: site.extraUrls || [],
        up: null,
        status: null,
        ms: null,
        error: null,
        checkedAt: null,
        consecutiveFails: 0,
      };
    }
    return {
      id: site.id,
      name: row.name || site.name || site.id,
      url: row.url || site.url,
      extraUrls: row.extraUrls || site.extraUrls || [],
      up: row.up,
      status: row.status,
      ms: row.ms,
      error: row.error,
      checkedAt: row.checkedAt,
      consecutiveFails: row.consecutiveFails || 0,
      probes: row.probes || [],
    };
  });
  const known = results.filter((r) => r.up !== null);
  const upCount = known.filter((r) => r.up).length;
  return {
    checkedAt: state.checkedAt,
    total: results.length,
    upCount,
    downCount: known.length - upCount,
    unchecked: results.length - known.length,
    results,
    alertsConfig: alertConfigStatus(),
    intervalMs: inventory.intervalMs,
  };
}

export function formatTable(report) {
  const lines = [];
  lines.push(
    `${report.upCount}/${report.total} up` +
      (report.checkedAt ? `  checked ${report.checkedAt}` : '')
  );
  const nameWidth = Math.max(...report.results.map((r) => r.id.length), 4);
  for (const row of report.results) {
    const flag = row.up ? 'UP  ' : 'DOWN';
    const status = row.status == null ? '-' : String(row.status);
    const ms = row.ms == null ? '-' : `${row.ms}ms`;
    const extra = row.up ? '' : `  ${row.error || ''}`.trimEnd();
    lines.push(`${flag}  ${row.id.padEnd(nameWidth)}  ${status.padStart(3)}  ${ms.padStart(7)}  ${row.url}${extra ? `  ${extra}` : ''}`);
  }
  if (report.alerts?.length) {
    lines.push('');
    lines.push(formatAlertText(report.alerts));
    if (report.delivery?.sent?.length) {
      lines.push(`Alerts sent: ${report.delivery.sent.join(', ')}`);
    }
    if (report.delivery?.errors?.length) {
      lines.push(`Alert errors: ${report.delivery.errors.join('; ')}`);
    }
  }
  return lines.join('\n');
}

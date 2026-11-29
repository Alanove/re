/**
 * Schedule, lock, and last-run status for the Brains catalogue sync.
 * The web process reads these. It does not run the catalogue itself.
 */
import * as fs from 'fs';
import * as path from 'path';
import { db } from '../config/database';

export const BRAINS_LOG_DIR = path.resolve(process.cwd(), 'logs');
export const BRAINS_LOCK_PATH = path.join(BRAINS_LOG_DIR, 'brains-sync.lock');
export const BRAINS_STATUS_PATH = path.join(BRAINS_LOG_DIR, 'brains-sync-status.json');
export const BRAINS_LOG_PATH = path.join(BRAINS_LOG_DIR, 'brains-sync.log');

export interface BrainsSchedule {
  enabled: boolean;
  hour: number;
}

export interface BrainsStatusFile {
  finishedAt: string;
  ok: boolean;
  updated: number;
  message: string;
}

export function beirutParts(date = new Date()): { hour: number; day: string } {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: 'Asia/Beirut',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    hourCycle: 'h23'
  }).formatToParts(date);
  const read = (type: string): string => parts.find((part) => part.type === type)?.value || '';
  const hour = Number(read('hour'));
  return {
    hour: Number.isFinite(hour) ? hour % 24 : 0,
    day: `${read('year')}-${read('month')}-${read('day')}`
  };
}

function pidAlive(pid: number): boolean {
  if (!Number.isFinite(pid) || pid <= 0) return false;
  try {
    process.kill(pid, 0);
    return true;
  } catch {
    return false;
  }
}

export function brainsLockHeld(): boolean {
  if (!fs.existsSync(BRAINS_LOCK_PATH)) return false;
  const pid = Number(fs.readFileSync(BRAINS_LOCK_PATH, 'utf8'));
  if (pidAlive(pid)) return true;
  try {
    fs.unlinkSync(BRAINS_LOCK_PATH);
  } catch {
    return true;
  }
  return false;
}

export function acquireBrainsLock(): boolean {
  fs.mkdirSync(BRAINS_LOG_DIR, { recursive: true });
  if (brainsLockHeld()) return false;
  try {
    const fd = fs.openSync(BRAINS_LOCK_PATH, 'wx');
    fs.writeFileSync(fd, String(process.pid));
    fs.closeSync(fd);
    return true;
  } catch {
    return false;
  }
}

export function releaseBrainsLock(): void {
  try {
    fs.unlinkSync(BRAINS_LOCK_PATH);
  } catch {
    /* already released */
  }
}

export async function readBrainsSchedule(): Promise<BrainsSchedule> {
  const [rows] = await db.query<any>(
    `SELECT setting_key, setting_value FROM site_settings
     WHERE setting_key IN ('ecommerce_brains_sync_enabled', 'ecommerce_brains_sync_hour')`
  );
  let enabled = true;
  let hour = 10;
  for (const row of rows as Array<{ setting_key: string; setting_value: string }>) {
    if (row.setting_key === 'ecommerce_brains_sync_enabled') {
      enabled = row.setting_value !== '0' && row.setting_value !== 'false';
    }
    if (row.setting_key === 'ecommerce_brains_sync_hour') {
      const parsed = Number(row.setting_value);
      if (Number.isInteger(parsed) && parsed >= 0 && parsed <= 23) hour = parsed;
    }
  }
  return { enabled, hour };
}

export async function saveBrainsSchedule(schedule: BrainsSchedule): Promise<void> {
  const pairs: Array<[string, string]> = [
    ['ecommerce_brains_sync_enabled', schedule.enabled ? '1' : '0'],
    ['ecommerce_brains_sync_hour', String(schedule.hour)]
  ];
  for (const [key, value] of pairs) {
    await db.query(
      `INSERT INTO site_settings (setting_key, setting_value, updated_at)
       VALUES (?, ?, NOW())
       ON DUPLICATE KEY UPDATE setting_value = ?, updated_at = NOW()`,
      [key, value, value]
    );
  }
}

export function readBrainsStatus(): BrainsStatusFile | null {
  try {
    const parsed = JSON.parse(fs.readFileSync(BRAINS_STATUS_PATH, 'utf8')) as BrainsStatusFile;
    if (!parsed || typeof parsed.finishedAt !== 'string') return null;
    return parsed;
  } catch {
    return null;
  }
}

export function writeBrainsStatus(status: BrainsStatusFile): void {
  fs.mkdirSync(BRAINS_LOG_DIR, { recursive: true });
  fs.writeFileSync(BRAINS_STATUS_PATH, `${JSON.stringify(status)}\n`);
}

function readBrainsLogChunk(maxBytes: number): string {
  const stat = fs.statSync(BRAINS_LOG_PATH);
  const start = Math.max(0, stat.size - maxBytes);
  const fd = fs.openSync(BRAINS_LOG_PATH, 'r');
  try {
    const length = stat.size - start;
    const buffer = Buffer.alloc(length);
    fs.readSync(fd, buffer, 0, length, start);
    const text = buffer.toString('utf8');
    const cut = text.indexOf('\n');
    return start > 0 && cut >= 0 ? text.slice(cut + 1) : text;
  } finally {
    fs.closeSync(fd);
  }
}

export function readBrainsLogTail(maxBytes = 4000): string {
  try {
    return readBrainsLogChunk(maxBytes);
  } catch {
    return '';
  }
}

/** Last N lines, reading only the end of the file so a large log cannot fill memory. */
export function readBrainsLogLines(maxLines = 500): string {
  try {
    const cappedLines = Math.max(1, Math.min(maxLines, 500));
    const text = readBrainsLogChunk(Math.min(1024 * 1024, cappedLines * 2048));
    const lines = text.split(/\r?\n/).filter((line, index, all) => line.length > 0 || index < all.length - 1);
    if (lines.length <= cappedLines) return lines.join('\n');
    return lines.slice(-cappedLines).join('\n');
  } catch {
    return '';
  }
}

export function alreadyRanToday(status: BrainsStatusFile | null, day: string): boolean {
  if (!status?.ok) return false;
  const finished = new Date(status.finishedAt);
  if (Number.isNaN(finished.getTime())) return false;
  return beirutParts(finished).day === day;
}

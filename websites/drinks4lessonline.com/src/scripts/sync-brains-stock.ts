/**
 * One Brains catalogue run.
 * Hourly aaPanel cron calls this with no arguments.
 * A manual run from the dashboard or `npm run brains:sync` passes --now.
 */
import dotenv from 'dotenv';
import * as path from 'path';

const nodeEnv = process.env.NODE_ENV || 'development';
dotenv.config({ path: path.resolve(process.cwd(), `.env.${nodeEnv}`), override: true });
dotenv.config({ path: path.resolve(process.cwd(), '.env') });

import { db } from '../config/database';
import { syncBrainsStock } from '../services/brainsSyncService';
import {
  acquireBrainsLock,
  alreadyRanToday,
  beirutParts,
  readBrainsLogTail,
  readBrainsSchedule,
  readBrainsStatus,
  releaseBrainsLock,
  writeBrainsStatus
} from '../services/brainsSyncControl';

async function main(): Promise<void> {
  const manual = process.argv.includes('--now');
  if (!manual) {
    const schedule = await readBrainsSchedule();
    const now = beirutParts();
    const due = schedule.enabled && now.hour === schedule.hour && !alreadyRanToday(readBrainsStatus(), now.day);
    if (!due) {
      await db.close();
      process.exit(0);
    }
  }
  if (!acquireBrainsLock()) {
    console.error('Brains sync is already running');
    await db.close();
    process.exit(0);
  }
  try {
    await syncBrainsStock();
    const tail = readBrainsLogTail(800);
    const updatedMatch = tail.match(/API END updated (\d+)/);
    writeBrainsStatus({
      finishedAt: new Date().toISOString(),
      ok: true,
      updated: updatedMatch ? Number(updatedMatch[1]) : 0,
      message: updatedMatch ? updatedMatch[0] : 'Finished'
    });
    await db.close();
    process.exit(0);
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Sync failed';
    writeBrainsStatus({
      finishedAt: new Date().toISOString(),
      ok: false,
      updated: 0,
      message
    });
    console.error(error);
    await db.close();
    process.exit(1);
  } finally {
    releaseBrainsLock();
  }
}

main().catch(async (error) => {
  console.error(error);
  try {
    await db.close();
  } catch {
    /* pool may already be closed */
  }
  process.exit(1);
});

#!/usr/bin/env node
/**
 * Laptop health monitor for every live site.
 *
 *   node scripts/health/health.mjs check
 *   node scripts/health/health.mjs ui
 *   node scripts/health/health.mjs watch
 */
import { spawn } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  formatTable,
  loadInventory,
  runCheck,
  snapshot,
} from './health-lib.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

function usage() {
  console.log(`All-sites health monitor (this laptop only)

  node scripts/health/health.mjs check    Probe every site once and print a table
  node scripts/health/health.mjs ui       Open the local status page on 127.0.0.1:8788
  node scripts/health/health.mjs watch    Keep checking on the interval in sites.json
`);
}

async function cmdCheck() {
  const report = await runCheck({ notify: true });
  console.log(formatTable(report));
  process.exit(report.downCount > 0 ? 1 : 0);
}

function cmdUi() {
  const child = spawn(process.execPath, [path.join(__dirname, 'health-ui.mjs')], {
    stdio: 'inherit',
    cwd: process.cwd(),
  });
  child.on('exit', (code) => process.exit(code ?? 0));
}

async function cmdWatch() {
  const inventory = loadInventory();
  console.log(`Watching ${inventory.sites.length} sites every ${Math.round(inventory.intervalMs / 1000)}s. Ctrl+C to stop.`);
  console.log('Alerts fire only while this process is running and the laptop is awake.');

  const tick = async () => {
    try {
      const report = await runCheck({ notify: true });
      const down = report.results.filter((r) => !r.up).map((r) => r.id);
      const stamp = new Date().toISOString();
      if (down.length) {
        console.log(`${stamp}  ${report.upCount}/${report.total} up  DOWN: ${down.join(', ')}`);
      } else {
        console.log(`${stamp}  ${report.upCount}/${report.total} up`);
      }
      if (report.delivery?.errors?.length) {
        console.log(`  alert errors: ${report.delivery.errors.join('; ')}`);
      }
    } catch (err) {
      console.error(`${new Date().toISOString()}  check failed: ${err.message}`);
    }
  };

  await tick();
  setInterval(tick, inventory.intervalMs);
}

const command = process.argv[2] || 'check';

if (command === '-h' || command === '--help' || command === 'help') {
  usage();
} else if (command === 'check') {
  await cmdCheck();
} else if (command === 'ui') {
  cmdUi();
} else if (command === 'watch') {
  await cmdWatch();
} else if (command === 'status') {
  const snap = snapshot();
  console.log(formatTable({ ...snap, results: snap.results.map((r) => ({ ...r, up: Boolean(r.up) })) }));
} else {
  usage();
  process.exit(1);
}

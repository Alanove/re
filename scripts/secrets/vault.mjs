#!/usr/bin/env node
/**
 * Encrypted catalog of site admin logins (docs/site-secrets.vault).
 *
 * Usage:
 *   node scripts/secrets/vault.mjs prepare   Collect from env files (plaintext, gitignored)
 *   node scripts/secrets/vault.mjs ui        Open the local encrypt / view UI
 *   node scripts/secrets/vault.mjs seed      Collect + encrypt in one step (CLI)
 *   node scripts/secrets/vault.mjs show [site]
 *   node scripts/secrets/vault.mjs lock | unlock
 *   node scripts/secrets/vault.mjs set <site> --email x --password y
 */
import fs from 'node:fs';
import path from 'node:path';
import readline from 'node:readline';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import {
  REPO_ROOT,
  VAULT_PATH,
  PLAIN_PATH,
  collectSitesFromDisk,
  encryptJson,
  decryptEnvelope,
  writeVault,
  writePlain,
  readVaultFile,
  removePlain,
} from './vault-lib.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

function fail(message) {
  console.error(`ERROR: ${message}`);
  process.exit(1);
}

function usage() {
  console.log(`Encrypted site-login vault

  node scripts/secrets/vault.mjs prepare           Collect logins into docs/site-secrets.json
  node scripts/secrets/vault.mjs ui                Open local UI to encrypt / view / edit
  node scripts/secrets/vault.mjs seed              Collect + encrypt (CLI passphrase)
  node scripts/secrets/vault.mjs show [site]       Decrypt and print
  node scripts/secrets/vault.mjs unlock            Decrypt to docs/site-secrets.json
  node scripts/secrets/vault.mjs lock              Encrypt plaintext into the vault
  node scripts/secrets/vault.mjs set <site> ...    Update one site then re-lock

First time: prepare → ui (encrypt with your passphrase) → commit docs/site-secrets.vault`);
}

function askHidden(prompt) {
  return new Promise((resolve) => {
    const stdin = process.stdin;
    const stdout = process.stdout;
    if (!stdin.isTTY) {
      const rl = readline.createInterface({ input: stdin, output: stdout });
      rl.question(prompt, (answer) => {
        rl.close();
        resolve(answer);
      });
      return;
    }
    stdout.write(prompt);
    stdin.setRawMode(true);
    stdin.resume();
    stdin.setEncoding('utf8');
    let value = '';
    const onData = (char) => {
      if (char === '\n' || char === '\r' || char === '\u0004') {
        stdin.setRawMode(false);
        stdin.pause();
        stdin.removeListener('data', onData);
        stdout.write('\n');
        resolve(value);
        return;
      }
      if (char === '\u0003') {
        stdin.setRawMode(false);
        process.exit(130);
      }
      if (char === '\u007f' || char === '\b') {
        if (value.length > 0) {
          value = value.slice(0, -1);
          stdout.write('\b \b');
        }
        return;
      }
      value += char;
      stdout.write('*');
    };
    stdin.on('data', onData);
  });
}

async function readPassphrase(confirm = false) {
  const first = await askHidden('Vault passphrase: ');
  if (!first) fail('Passphrase is required.');
  if (confirm) {
    const second = await askHidden('Confirm passphrase: ');
    if (first !== second) fail('Passphrases do not match.');
  }
  return first;
}

function printSite(name, entry) {
  console.log(`\n[${name}]`);
  console.log(`  adminUrl:      ${entry.adminUrl || ''}`);
  console.log(`  adminEmail:    ${entry.adminEmail || ''}`);
  console.log(`  adminPassword: ${entry.adminPassword || ''}`);
  if (entry.notes) console.log(`  notes:         ${entry.notes}`);
}

function cmdPrepare() {
  const payload = collectSitesFromDisk();
  const count = Object.keys(payload.sites).length;
  writePlain(payload);
  console.log(`Collected ${count} site(s) into ${path.relative(REPO_ROOT, PLAIN_PATH)}`);
  console.log('This file is gitignored. Next: node scripts/secrets/vault.mjs ui');
}

async function cmdSeed() {
  const payload = collectSitesFromDisk();
  const count = Object.keys(payload.sites).length;
  console.log(`Collected ${count} site(s) from websites/*/ env files.`);
  const passphrase = await readPassphrase(true);
  writeVault(encryptJson(payload, passphrase));
  removePlain();
  console.log(`Wrote encrypted vault: ${path.relative(REPO_ROOT, VAULT_PATH)}`);
  console.log('Commit the .vault file. Do not commit a plaintext unlock.');
}

async function cmdShow(siteFilter) {
  const passphrase = await readPassphrase(false);
  let data;
  try {
    data = decryptEnvelope(readVaultFile(), passphrase);
  } catch (err) {
    fail(err.message);
  }
  const names = Object.keys(data.sites || {}).sort();
  if (siteFilter) {
    if (!data.sites[siteFilter]) fail(`Site "${siteFilter}" is not in the vault.`);
    printSite(siteFilter, data.sites[siteFilter]);
    return;
  }
  console.log(`Updated: ${data.updatedAt || '(unknown)'}`);
  console.log(`Sites:   ${names.length}`);
  for (const name of names) printSite(name, data.sites[name]);
}

async function cmdUnlock() {
  const passphrase = await readPassphrase(false);
  let data;
  try {
    data = decryptEnvelope(readVaultFile(), passphrase);
  } catch (err) {
    fail(err.message);
  }
  writePlain(data);
  console.log(`Unlocked to ${path.relative(REPO_ROOT, PLAIN_PATH)} (gitignored).`);
  console.log('Edit it, then run lock or use the UI.');
}

async function cmdLock() {
  if (!fs.existsSync(PLAIN_PATH)) {
    fail(`Missing ${path.relative(REPO_ROOT, PLAIN_PATH)}. Run prepare or unlock first.`);
  }
  const data = JSON.parse(fs.readFileSync(PLAIN_PATH, 'utf8'));
  data.updatedAt = new Date().toISOString();
  const passphrase = await readPassphrase(true);
  writeVault(encryptJson(data, passphrase));
  removePlain();
  console.log(`Locked into ${path.relative(REPO_ROOT, VAULT_PATH)} and removed plaintext.`);
}

async function cmdSet(site, args) {
  if (!site) fail('Usage: vault.mjs set <site> --email ... --password ... [--url ...] [--notes ...]');
  const passphrase = await readPassphrase(false);
  let data;
  try {
    data = decryptEnvelope(readVaultFile(), passphrase);
  } catch (err) {
    fail(err.message);
  }
  data.sites = data.sites || {};
  const entry = data.sites[site] || {
    adminUrl: `https://${site}/admin`,
    adminEmail: '',
    adminPassword: '',
    notes: '',
  };
  for (let i = 0; i < args.length; i += 1) {
    const flag = args[i];
    const value = args[i + 1];
    if (!value || value.startsWith('--')) fail(`Missing value for ${flag}`);
    if (flag === '--email') entry.adminEmail = value;
    else if (flag === '--password') entry.adminPassword = value;
    else if (flag === '--url') entry.adminUrl = value;
    else if (flag === '--notes') entry.notes = value;
    else fail(`Unknown flag: ${flag}`);
    i += 1;
  }
  data.sites[site] = entry;
  data.updatedAt = new Date().toISOString();
  const confirm = await readPassphrase(true);
  writeVault(encryptJson(data, confirm));
  removePlain();
  console.log(`Updated ${site} in ${path.relative(REPO_ROOT, VAULT_PATH)}`);
}

function cmdUi() {
  const uiScript = path.join(__dirname, 'vault-ui.mjs');
  const child = spawn(process.execPath, [uiScript], {
    stdio: 'inherit',
    cwd: REPO_ROOT,
  });
  child.on('exit', (code) => process.exit(code ?? 0));
}

const [cmd, ...rest] = process.argv.slice(2);
switch (cmd) {
  case 'prepare':
    cmdPrepare();
    break;
  case 'ui':
    cmdUi();
    break;
  case 'seed':
    await cmdSeed();
    break;
  case 'show':
    await cmdShow(rest[0]);
    break;
  case 'unlock':
    await cmdUnlock();
    break;
  case 'lock':
    await cmdLock();
    break;
  case 'set':
    await cmdSet(rest[0], rest.slice(1));
    break;
  case '-h':
  case '--help':
  case 'help':
  case undefined:
    usage();
    break;
  default:
    fail(`Unknown command: ${cmd}`);
}

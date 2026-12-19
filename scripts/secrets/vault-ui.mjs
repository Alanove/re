#!/usr/bin/env node
/**
 * Local-only UI for the site secrets vault (127.0.0.1).
 * Passphrase is typed in the browser and only sent to this loopback process.
 */
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { exec } from 'node:child_process';
import {
  collectSitesFromDisk,
  encryptJson,
  decryptEnvelope,
  writeVault,
  writePlain,
  readVaultFile,
  readPlainFile,
  removePlain,
  vaultStatus,
  PLAIN_PATH,
} from './vault-lib.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const UI_DIR = path.join(__dirname, 'ui');
const HOST = '127.0.0.1';
const PORT = Number(process.env.VAULT_UI_PORT || 8787);

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
};

function sendJson(res, status, body) {
  const raw = JSON.stringify(body);
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
  });
  res.end(raw);
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    req.on('data', (c) => chunks.push(c));
    req.on('end', () => {
      const raw = Buffer.concat(chunks).toString('utf8');
      if (!raw) return resolve({});
      try {
        resolve(JSON.parse(raw));
      } catch {
        reject(new Error('Invalid JSON body'));
      }
    });
    req.on('error', reject);
  });
}

function serveStatic(req, res) {
  let urlPath = req.url === '/' ? '/index.html' : req.url.split('?')[0];
  if (urlPath.includes('..')) {
    res.writeHead(400).end('Bad path');
    return;
  }
  const filePath = path.join(UI_DIR, urlPath.replace(/^\//, ''));
  if (!filePath.startsWith(UI_DIR) || !fs.existsSync(filePath) || !fs.statSync(filePath).isFile()) {
    res.writeHead(404).end('Not found');
    return;
  }
  const ext = path.extname(filePath);
  res.writeHead(200, {
    'Content-Type': MIME[ext] || 'application/octet-stream',
    'Cache-Control': 'no-store',
  });
  fs.createReadStream(filePath).pipe(res);
}

async function handleApi(req, res) {
  const { method, url } = req;
  try {
    if (method === 'GET' && url === '/api/status') {
      return sendJson(res, 200, vaultStatus());
    }

    if (method === 'POST' && url === '/api/collect') {
      const payload = collectSitesFromDisk();
      writePlain(payload);
      return sendJson(res, 200, {
        ok: true,
        count: Object.keys(payload.sites).length,
        ...vaultStatus(),
      });
    }

    if (method === 'POST' && url === '/api/lock') {
      const body = await readBody(req);
      const passphrase = String(body.passphrase || '');
      if (passphrase.length < 8) {
        return sendJson(res, 400, { error: 'Passphrase must be at least 8 characters.' });
      }
      if (!fs.existsSync(PLAIN_PATH)) {
        return sendJson(res, 400, { error: 'No plaintext to encrypt. Collect from sites first.' });
      }
      const data = readPlainFile();
      data.updatedAt = new Date().toISOString();
      writeVault(encryptJson(data, passphrase));
      removePlain();
      return sendJson(res, 200, { ok: true, ...vaultStatus() });
    }

    if (method === 'POST' && url === '/api/unlock') {
      const body = await readBody(req);
      const passphrase = String(body.passphrase || '');
      if (!passphrase) return sendJson(res, 400, { error: 'Passphrase required.' });
      // Prefer vault; fall back to plaintext if not encrypted yet.
      let payload;
      try {
        payload = decryptEnvelope(readVaultFile(), passphrase);
      } catch (err) {
        if (fs.existsSync(PLAIN_PATH) && !vaultStatus().vaultExists) {
          return sendJson(res, 400, {
            error: 'Vault not encrypted yet. Use Encrypt & lock first (no unlock needed for plaintext).',
          });
        }
        return sendJson(res, 401, { error: err.message });
      }
      return sendJson(res, 200, { ok: true, payload });
    }

    if (method === 'POST' && url === '/api/save-locked') {
      const body = await readBody(req);
      const passphrase = String(body.passphrase || '');
      const payload = body.payload;
      if (!passphrase || !payload || typeof payload !== 'object') {
        return sendJson(res, 400, { error: 'passphrase and payload are required.' });
      }
      // Verify passphrase against existing vault when present.
      if (vaultStatus().vaultExists) {
        try {
          decryptEnvelope(readVaultFile(), passphrase);
        } catch (err) {
          return sendJson(res, 401, { error: err.message });
        }
      }
      payload.updatedAt = new Date().toISOString();
      writeVault(encryptJson(payload, passphrase));
      removePlain();
      return sendJson(res, 200, { ok: true, ...vaultStatus() });
    }

    if (method === 'GET' && url === '/api/plain') {
      // Only for preview after collect, before encrypt — helps the UI show a table.
      if (!fs.existsSync(PLAIN_PATH)) {
        return sendJson(res, 404, { error: 'No plaintext file.' });
      }
      return sendJson(res, 200, { ok: true, payload: readPlainFile() });
    }

    sendJson(res, 404, { error: 'Not found' });
  } catch (err) {
    sendJson(res, 500, { error: err.message || 'Server error' });
  }
}

const server = http.createServer((req, res) => {
  if (req.url?.startsWith('/api/')) {
    handleApi(req, res);
    return;
  }
  serveStatic(req, res);
});

server.listen(PORT, HOST, () => {
  const url = `http://${HOST}:${PORT}/`;
  console.log(`Site secrets UI: ${url}`);
  console.log('Listening on loopback only. Ctrl+C to stop.');
  const openCmd =
    process.platform === 'win32'
      ? `start "" "${url}"`
      : process.platform === 'darwin'
        ? `open "${url}"`
        : `xdg-open "${url}"`;
  exec(openCmd, () => {});
});

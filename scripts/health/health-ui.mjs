#!/usr/bin/env node
/**
 * Local-only status page for all-sites health (127.0.0.1).
 */
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { exec } from 'node:child_process';
import {
  runCheck,
  sendTestEmail,
  sendTestTelegram,
  snapshot,
} from './health-lib.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const UI_DIR = path.join(__dirname, 'ui');
const HOST = '127.0.0.1';
const PORT = Number(process.env.HEALTH_UI_PORT || 8788);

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
  const url = req.url.split('?')[0];
  const { method } = req;
  try {
    if (method === 'GET' && url === '/api/status') {
      return sendJson(res, 200, snapshot());
    }
    if (method === 'POST' && url === '/api/check') {
      const report = await runCheck({ notify: true });
      return sendJson(res, 200, {
        ...snapshot(),
        lastRun: {
          alerts: report.alerts,
          delivery: report.delivery,
        },
      });
    }
    if (method === 'POST' && url === '/api/test-email') {
      await sendTestEmail();
      return sendJson(res, 200, { ok: true });
    }
    if (method === 'POST' && url === '/api/test-telegram') {
      await sendTestTelegram();
      return sendJson(res, 200, { ok: true });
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
  console.log(`Site health UI: ${url}`);
  console.log('Listening on loopback only. Ctrl+C to stop.');
  const openCmd =
    process.platform === 'win32'
      ? `start "" "${url}"`
      : process.platform === 'darwin'
        ? `open "${url}"`
        : `xdg-open "${url}"`;
  exec(openCmd, () => {});
});

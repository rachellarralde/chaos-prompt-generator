#!/usr/bin/env node
import http from 'http';
import { readFile, stat } from 'fs/promises';
import { createReadStream } from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { buildBattleContext, getBattleModels, runBattle } from './lib/battle.js';
import { loadLeaderboardSnapshot, recordBattle } from './lib/leaderboard.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = __dirname;
const LEADERBOARD_FILE = path.join(ROOT, 'data', 'leaderboard.json');

await loadEnv();

const GROQ_API_KEY = process.env.GROQ_API_KEY;
if (!GROQ_API_KEY) {
  console.warn('[Groq] Warning: GROQ_API_KEY is not defined. POST /api/battle will return 500.');
}

const RATE_LIMIT_WINDOW_MS = Number(process.env.RATE_LIMIT_WINDOW_MS || 60_000);
const RATE_LIMIT_MAX = Number(process.env.RATE_LIMIT_MAX || 12);
const rateBucket = new Map();

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.txt': 'text/plain; charset=utf-8'
};

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, `http://${req.headers.host || 'localhost'}`);

  if (req.method === 'GET' && url.pathname === '/api/leaderboard') {
    return handleLeaderboardRequest(res);
  }

  if (req.method === 'POST' && url.pathname === '/api/battle') {
    return handleBattleRequest(req, res);
  }

  if (req.method === 'GET') {
    return serveStatic(url, res);
  }

  res.writeHead(405, { 'Content-Type': 'text/plain; charset=utf-8' });
  res.end('Method Not Allowed');
});

const PORT = Number(process.env.PORT || 3000);
server.listen(PORT, () => {
  console.log(`Chaos Prompt Battleground listening on http://localhost:${PORT}`);
});

async function serveStatic(url, res) {
  let pathname = decodeURIComponent(url.pathname);
  if (pathname === '/') pathname = '/index.html';

  const safePath = path.normalize(pathname).replace(/^(\.\.[/\\])+/, '');
  const fullPath = path.join(ROOT, safePath);

  try {
    const fileStat = await stat(fullPath);
    if (fileStat.isDirectory()) {
      res.writeHead(403, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('Directory access is forbidden');
      return;
    }
  } catch {
    res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('Not found');
    return;
  }

  const ext = path.extname(fullPath);
  const contentType = MIME_TYPES[ext] || 'application/octet-stream';
  res.writeHead(200, { 'Content-Type': contentType });
  createReadStream(fullPath).pipe(res);
}

async function handleLeaderboardRequest(res) {
  try {
    const leaderboard = await loadLeaderboardSnapshot(LEADERBOARD_FILE);
    sendJson(res, 200, {
      leaderboard,
      models: getBattleModels()
    });
  } catch (error) {
    console.error('[leaderboard] Unable to load leaderboard', error);
    sendJson(res, 500, { error: 'Unable to load leaderboard' });
  }
}

async function handleBattleRequest(req, res) {
  if (!GROQ_API_KEY) {
    sendJson(res, 500, { error: 'Server not configured for AI generation' });
    return;
  }

  const clientKey = rateLimitKey(req);
  if (isRateLimited(clientKey)) {
    sendJson(res, 429, { error: 'Too many battle requests. Slow down for a minute.' });
    return;
  }

  let payload;
  try {
    payload = await readJsonBody(req);
  } catch (error) {
    sendJson(res, error.statusCode || 400, { error: error.message || 'Invalid JSON payload' });
    return;
  }

  const models = parseRequestedModels(payload?.models);
  if (!models.length) {
    sendJson(res, 400, { error: 'At least one model is required' });
    return;
  }

  const ctx = buildBattleContext(payload);

  try {
    const battle = await runBattle({
      apiKey: GROQ_API_KEY,
      models,
      ctx
    });

    if (!battle.successfulModels) {
      sendJson(res, 502, {
        error: 'Every model failed this round',
        battle
      });
      return;
    }

    const leaderboard = await recordBattle(LEADERBOARD_FILE, battle);
    sendJson(res, 200, {
      battle,
      leaderboard
    });
  } catch (error) {
    console.error('[battle] Unable to run battle', error);
    sendJson(res, 502, { error: 'Unable to run prompt battle right now' });
  }
}

async function readJsonBody(req) {
  let body = '';

  for await (const chunk of req) {
    body += chunk.toString();
    if (body.length > 25_000) {
      const error = new Error('Request body too large');
      error.statusCode = 413;
      throw error;
    }
  }

  if (!body.trim()) return {};

  try {
    return JSON.parse(body);
  } catch {
    const error = new Error('Invalid JSON payload');
    error.statusCode = 400;
    throw error;
  }
}

async function loadEnv() {
  try {
    const envRaw = await readFile(path.join(ROOT, '.env'), 'utf8');
    for (const line of envRaw.split(/\r?\n/)) {
      if (!line || line.trim().startsWith('#')) continue;
      const idx = line.indexOf('=');
      if (idx === -1) continue;
      const key = line.slice(0, idx).trim();
      const value = line.slice(idx + 1).trim();
      if (key && !(key in process.env)) {
        process.env[key] = value;
      }
    }
  } catch {
    // No local env file.
  }
}

function parseRequestedModels(models) {
  if (!Array.isArray(models)) {
    return getBattleModels();
  }

  return models
    .map((model) => String(model || '').trim())
    .filter(Boolean)
    .slice(0, 8);
}

function sendJson(res, statusCode, payload) {
  res.writeHead(statusCode, { 'Content-Type': 'application/json; charset=utf-8' });
  res.end(JSON.stringify(payload));
}

function rateLimitKey(req) {
  return req.headers['x-forwarded-for']?.split(',')[0]?.trim() || req.socket.remoteAddress || 'unknown';
}

function isRateLimited(key) {
  const now = Date.now();
  const bucket = rateBucket.get(key) || { count: 0, expires: now + RATE_LIMIT_WINDOW_MS };

  if (now > bucket.expires) {
    bucket.count = 0;
    bucket.expires = now + RATE_LIMIT_WINDOW_MS;
  }

  bucket.count += 1;
  rateBucket.set(key, bucket);

  return bucket.count > RATE_LIMIT_MAX;
}

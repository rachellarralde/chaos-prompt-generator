import path from 'path';
import { buildBattleContext, getBattleModels, runBattle } from '../../lib/battle.js';
import { recordBattle } from '../../lib/leaderboard.js';

const GROQ_API_KEY = process.env.GROQ_API_KEY;
const RATE_LIMIT_WINDOW_MS = Number(process.env.RATE_LIMIT_WINDOW_MS || 60_000);
const RATE_LIMIT_MAX = Number(process.env.RATE_LIMIT_MAX || 12);
const LEADERBOARD_FILE = path.join(process.cwd(), 'data', 'leaderboard.json');
const rateBucket = new Map();

export async function handler(event) {
  if (event.httpMethod !== 'POST') {
    return json(405, { error: 'Method Not Allowed' });
  }

  if (!GROQ_API_KEY) {
    return json(500, { error: 'Server not configured for AI generation' });
  }

  if (isRateLimited(getClientKey(event))) {
    return json(429, { error: 'Too many battle requests. Slow down for a minute.' });
  }

  let payload;
  try {
    payload = event.body ? JSON.parse(event.body) : {};
  } catch {
    return json(400, { error: 'Invalid JSON payload' });
  }

  const models = Array.isArray(payload?.models) && payload.models.length
    ? payload.models.map((model) => String(model || '').trim()).filter(Boolean).slice(0, 8)
    : getBattleModels();

  try {
    const battle = await runBattle({
      apiKey: GROQ_API_KEY,
      models,
      ctx: buildBattleContext(payload)
    });

    if (!battle.successfulModels) {
      return json(502, {
        error: 'Every model failed this round',
        battle
      });
    }

    const leaderboard = await recordBattle(LEADERBOARD_FILE, battle);
    return json(200, { battle, leaderboard });
  } catch (error) {
    console.error('[netlify battle] Request failed', error);
    return json(502, { error: 'Unable to run prompt battle right now' });
  }
}

function json(statusCode, payload) {
  return {
    statusCode,
    headers: {
      'Content-Type': 'application/json'
    },
    body: JSON.stringify(payload)
  };
}

function getClientKey(event) {
  const forwarded = event.headers['x-forwarded-for'];
  if (forwarded) {
    return forwarded.split(',')[0].trim();
  }
  return event.headers['client-ip'] || 'unknown';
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

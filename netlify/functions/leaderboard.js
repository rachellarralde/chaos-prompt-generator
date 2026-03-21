import path from 'path';
import { getBattleModels } from '../../lib/battle.js';
import { loadLeaderboardSnapshot } from '../../lib/leaderboard.js';

const LEADERBOARD_FILE = path.join(process.cwd(), 'data', 'leaderboard.json');

export async function handler(event) {
  if (event.httpMethod !== 'GET') {
    return {
      statusCode: 405,
      body: JSON.stringify({ error: 'Method Not Allowed' })
    };
  }

  try {
    const leaderboard = await loadLeaderboardSnapshot(LEADERBOARD_FILE);
    return {
      statusCode: 200,
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        leaderboard,
        models: getBattleModels()
      })
    };
  } catch (error) {
    console.error('[netlify leaderboard] Request failed', error);
    return {
      statusCode: 500,
      body: JSON.stringify({ error: 'Unable to load leaderboard' })
    };
  }
}

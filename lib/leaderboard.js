import { mkdir, readFile, writeFile } from 'fs/promises';
import path from 'path';

const EMPTY_LEADERBOARD = {
  models: {},
  recentBattles: []
};

export async function loadLeaderboardSnapshot(filePath) {
  const leaderboard = await readLeaderboard(filePath);
  return toSnapshot(leaderboard, true);
}

export async function recordBattle(filePath, battle) {
  const leaderboard = await readLeaderboard(filePath);

  for (const result of battle.results) {
    if (result.status !== 'ok') continue;

    const entry = normalizeModelEntry(leaderboard.models[result.model], result.model);
    entry.runs += 1;
    entry.wins += battle.winner?.model === result.model ? 1 : 0;
    entry.scoreSum += result.score.total;
    entry.bestScore = Math.max(entry.bestScore, result.score.total);
    entry.lastScore = result.score.total;
    entry.lastSummary = result.score.summary;
    entry.lastPromptPreview = trimPreview(result.prompt);
    entry.lastPlayedAt = battle.createdAt;
    entry.breakdownSum.format += result.score.breakdown.format;
    entry.breakdownSum.chaos += result.score.breakdown.chaos;
    entry.breakdownSum.range += result.score.breakdown.range;
    entry.breakdownSum.control += result.score.breakdown.control;
    leaderboard.models[result.model] = entry;
  }

  leaderboard.recentBattles.unshift({
    id: battle.id,
    createdAt: battle.createdAt,
    hint: battle.seed.hint,
    lane: battle.seed.lane,
    laneLabel: battle.seed.laneLabel,
    mission: battle.seed.mission,
    vibe: battle.seed.vibe,
    chaos: battle.seed.chaos,
    winner: battle.winner
      ? {
          model: battle.winner.model,
          score: battle.winner.score.total
        }
      : null,
    results: battle.results.map((result) => ({
      model: result.model,
      status: result.status,
      score: result.score?.total ?? null
    }))
  });
  leaderboard.recentBattles = leaderboard.recentBattles.slice(0, 18);

  let persisted = true;
  let warning = null;

  try {
    await mkdir(path.dirname(filePath), { recursive: true });
    await writeFile(filePath, `${JSON.stringify(leaderboard, null, 2)}\n`, 'utf8');
  } catch (error) {
    persisted = false;
    warning = String(error?.message || error);
  }

  return toSnapshot(leaderboard, persisted, warning);
}

async function readLeaderboard(filePath) {
  try {
    const raw = await readFile(filePath, 'utf8');
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed === 'object') {
      return {
        models: parsed.models || {},
        recentBattles: Array.isArray(parsed.recentBattles) ? parsed.recentBattles : []
      };
    }
  } catch (error) {
    if (error?.code !== 'ENOENT') {
      console.warn('[leaderboard] Failed to read leaderboard file:', error);
    }
  }

  return structuredClone(EMPTY_LEADERBOARD);
}

function toSnapshot(leaderboard, persisted, warning = null) {
  const models = Object.values(leaderboard.models)
    .map((entry) => {
      const averageScore = entry.runs ? round(entry.scoreSum / entry.runs, 1) : 0;
      const winRate = entry.runs ? round((entry.wins / entry.runs) * 100, 1) : 0;

      return {
        model: entry.model,
        runs: entry.runs,
        wins: entry.wins,
        winRate,
        averageScore,
        bestScore: entry.bestScore,
        lastScore: entry.lastScore,
        lastSummary: entry.lastSummary,
        lastPromptPreview: entry.lastPromptPreview,
        lastPlayedAt: entry.lastPlayedAt,
        breakdownAverage: {
          format: entry.runs ? round(entry.breakdownSum.format / entry.runs, 1) : 0,
          chaos: entry.runs ? round(entry.breakdownSum.chaos / entry.runs, 1) : 0,
          range: entry.runs ? round(entry.breakdownSum.range / entry.runs, 1) : 0,
          control: entry.runs ? round(entry.breakdownSum.control / entry.runs, 1) : 0
        }
      };
    })
    .sort((a, b) => {
      return (
        b.wins - a.wins ||
        b.averageScore - a.averageScore ||
        b.bestScore - a.bestScore ||
        a.model.localeCompare(b.model)
      );
    });

  return {
    persisted,
    warning,
    models,
    recentBattles: leaderboard.recentBattles
  };
}

function createModelEntry(model) {
  return {
    model,
    runs: 0,
    wins: 0,
    scoreSum: 0,
    bestScore: 0,
    lastScore: 0,
    lastSummary: '',
    lastPromptPreview: '',
    lastPlayedAt: null,
    breakdownSum: {
      format: 0,
      chaos: 0,
      range: 0,
      control: 0
    }
  };
}

function normalizeModelEntry(entry, model) {
  if (!entry) return createModelEntry(model);

  return {
    model,
    runs: Number(entry.runs || 0),
    wins: Number(entry.wins || 0),
    scoreSum: Number(entry.scoreSum || 0),
    bestScore: Number(entry.bestScore || 0),
    lastScore: Number(entry.lastScore || 0),
    lastSummary: entry.lastSummary || '',
    lastPromptPreview: entry.lastPromptPreview || '',
    lastPlayedAt: entry.lastPlayedAt || null,
    breakdownSum: {
      format: Number(entry.breakdownSum?.format || 0),
      chaos: Number(entry.breakdownSum?.chaos || 0),
      range: Number(entry.breakdownSum?.range || entry.breakdownSum?.cinema || 0),
      control: Number(entry.breakdownSum?.control || entry.breakdownSum?.discipline || 0)
    }
  };
}

function trimPreview(prompt) {
  return String(prompt || '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 180);
}

function round(value, precision) {
  const factor = 10 ** precision;
  return Math.round(value * factor) / factor;
}

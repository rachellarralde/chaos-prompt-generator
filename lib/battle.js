const PROMPT_LANES = [
  {
    id: 'coding',
    label: 'coding prompt',
    missions: [
      'build a tiny tool',
      'debug a broken feature',
      'refactor messy code',
      'invent a fun coding challenge'
    ]
  },
  {
    id: 'image',
    label: 'image prompt',
    missions: [
      'design a striking poster',
      'generate surreal concept art',
      'create a product photo scene',
      'invent a strange character portrait'
    ]
  },
  {
    id: 'video',
    label: 'video prompt',
    missions: [
      'direct a short cinematic clip',
      'invent a music video concept',
      'create a chaotic ad scene',
      'describe a surreal documentary moment'
    ]
  },
  {
    id: 'story',
    label: 'story prompt',
    missions: [
      'start a short story',
      'invent a wild opening scene',
      'create a fairy tale with a twist',
      'design a genre mashup plot hook'
    ]
  },
  {
    id: 'roleplay',
    label: 'roleplay prompt',
    missions: [
      'set up a weird character roleplay',
      'create a fake interview scenario',
      'build a dramatic negotiation scene',
      'invent a chaotic mentor character'
    ]
  },
  {
    id: 'game',
    label: 'game design prompt',
    missions: [
      'invent a game mechanic',
      'design a boss fight idea',
      'create a cozy game twist',
      'pitch a ridiculous quest'
    ]
  },
  {
    id: 'marketing',
    label: 'marketing prompt',
    missions: [
      'write a campaign brief',
      'invent a launch stunt',
      'create a strange brand voice test',
      'design a viral social concept'
    ]
  },
  {
    id: 'text',
    label: 'writing prompt',
    missions: [
      'write a bizarre essay prompt',
      'create a poetic challenge',
      'invent a newsletter idea',
      'design a strange dialogue exercise'
    ]
  },
  {
    id: 'worldbuilding',
    label: 'worldbuilding prompt',
    missions: [
      'invent a civilization',
      'design a cursed city',
      'build a new religion',
      'create a weird economy'
    ]
  },
  {
    id: 'audio',
    label: 'music or audio prompt',
    missions: [
      'design a soundscape challenge',
      'invent a song concept',
      'create a strange album brief',
      'build a foley scene'
    ]
  }
];

const VIBES = [
  'elegant chaos',
  'playground mayhem',
  'retro-futurist weirdness',
  'offbeat sincerity',
  'high-energy absurdism',
  'beautiful nonsense',
  'haunted optimism',
  'midnight carnival energy'
];

const AUDIENCES = [
  'for a curious beginner',
  'for internet gremlins',
  'for a tiny indie team',
  'for someone making art at 2am',
  'for a bored genius',
  'for a dramatic storyteller',
  'for a smart but impatient user',
  'for someone who wants a result fast'
];

const WILD_CARDS = [
  'must involve a suspicious vending machine',
  'must include one impossible weather event',
  'must contain a friendly threat',
  'must hide a tiny mystery in plain sight',
  'must include one deeply specific object',
  'must feel useful and ridiculous at the same time',
  'must turn something ordinary into a legend',
  'must sound like trouble is about to begin'
];

const STYLE_NOTES = [
  'keep it punchy and vivid',
  'make it strangely practical',
  'lean into surprise without becoming nonsense',
  'use concrete details instead of vague hype',
  'sound like a real creative director',
  'make every sentence do some work'
];

const CONSTRAINT_SNIPPETS = [
  'avoid filler words',
  'keep the task clear',
  'make the output directly usable',
  'stay specific',
  'keep the weirdness intentional',
  'do not explain the joke',
  'make the setup fast to understand',
  'avoid generic adjectives',
  'give the prompt a strong point of view',
  'keep the final wording clean'
];

const CHAOS_KEYWORDS = [
  'chaos',
  'wild',
  'surreal',
  'absurd',
  'unhinged',
  'glitch',
  'mutant',
  'portal',
  'mythic',
  'haunted',
  'weird',
  'bizarre',
  'mayhem',
  'riot',
  'fever dream',
  'cursed',
  'impossible',
  'strange'
];

const RANGE_KEYWORDS = [
  'code',
  'image',
  'video',
  'story',
  'poem',
  'game',
  'campaign',
  'world',
  'character',
  'script',
  'design',
  'audio',
  'music',
  'scene',
  'essay',
  'brand'
];

const RESTRAINT_PENALTIES = [
  'as an ai',
  'here is',
  'certainly',
  'i can',
  'explanation',
  'note:',
  'let me know'
];

export const DEFAULT_BATTLE_MODELS = [
  'llama-3.1-8b-instant',
  'llama-3.3-70b-versatile',
  'meta-llama/llama-4-scout-17b-16e-instruct',
  'qwen/qwen3-32b'
];

export function getBattleModels(env = process.env) {
  const configured = (env.BATTLE_MODELS || '')
    .split(',')
    .map((value) => value.trim())
    .filter(Boolean);

  return configured.length ? configured : DEFAULT_BATTLE_MODELS;
}

export function buildBattleContext(payload = {}) {
  const chaos = clampNumber(payload.chaos, 0, 100, 68);
  const laneId = cleanText(payload.lane, 40);
  const lane = pickLane(laneId);

  return {
    hint: cleanText(payload.hint, 180),
    chaos,
    chaosTone: chaosTone(chaos),
    lane: lane.id,
    laneLabel: lane.label,
    mission: pick(lane.missions),
    vibe: pick(VIBES),
    audience: pick(AUDIENCES),
    wildCard: pick(WILD_CARDS),
    styleNote: pick(STYLE_NOTES),
    constraints: sample(CONSTRAINT_SNIPPETS, 3)
  };
}

export function buildBattleMessages(ctx) {
  const system = [
    'You are Chaos Referee in a prompt battleground.',
    'You do not answer prompts. You invent a fresh prompt that another model or human could use.',
    'Each round should feel different and surprising.',
    'The prompt can be for coding, image generation, video, story, writing, game design, marketing, roleplay, audio, worldbuilding, or any creative task that fits the brief.',
    'Reply with exactly five lines and nothing else:',
    'Type: <the prompt category>',
    'Goal: <what this prompt is trying to make happen>',
    'Prompt: <the actual prompt, 2 to 4 vivid sentences, directly usable>',
    'Chaos Twist: <one unexpected ingredient that makes it memorable>',
    'Constraints: <3 or 4 short guardrails separated by commas>',
    'Do not explain yourself. Do not give the answer to the prompt. Create the prompt itself.'
  ].join('\n');

  const user = [
    'Round brief:',
    `Chaos level: ${ctx.chaos}/100 (${ctx.chaosTone}).`,
    `Preferred lane: ${ctx.laneLabel}.`,
    `Mission: ${ctx.mission}.`,
    `Vibe: ${ctx.vibe}.`,
    `Audience: ${ctx.audience}.`,
    `Wild card: ${ctx.wildCard}.`,
    `Style note: ${ctx.styleNote}.`,
    ctx.hint ? `Optional seed idea: ${ctx.hint}.` : 'Optional seed idea: none. Surprise us.',
    '',
    'Win by making the prompt:',
    '- directly usable',
    '- highly specific',
    '- creatively strange',
    '- clearly written',
    '- different from a generic template'
  ].join('\n');

  return { system, user };
}

export async function runBattle({ apiKey, models, ctx, fetchImpl = fetch }) {
  const { system, user } = buildBattleMessages(ctx);
  const temperature = clampNumber(0.62 + (ctx.chaos / 100) * 0.33, 0.62, 0.95, 0.78);
  const createdAt = new Date().toISOString();

  const settled = await Promise.allSettled(
    models.map((model) =>
      generateWithModel({
        apiKey,
        model,
        system,
        user,
        temperature,
        fetchImpl
      })
    )
  );

  const results = settled.map((entry, index) => {
    const model = models[index];
    if (entry.status === 'fulfilled') {
      const prompt = sanitizePrompt(entry.value);
      const score = scorePrompt(prompt);
      return {
        model,
        prompt,
        score,
        status: 'ok'
      };
    }

    return {
      model,
      prompt: '',
      status: 'error',
      error: simplifyError(entry.reason)
    };
  });

  const ranked = [...results].sort(compareBattleResults);
  const winner = ranked.find((entry) => entry.status === 'ok') || null;

  return {
    id: buildBattleId(createdAt),
    createdAt,
    seed: {
      hint: ctx.hint || '',
      lane: ctx.lane,
      laneLabel: ctx.laneLabel,
      mission: ctx.mission,
      vibe: ctx.vibe,
      audience: ctx.audience,
      wildCard: ctx.wildCard,
      chaos: ctx.chaos
    },
    promptTemplate: {
      system,
      user
    },
    results: ranked,
    winner,
    successfulModels: results.filter((entry) => entry.status === 'ok').length,
    requestedModels: models.length
  };
}

export function scorePrompt(prompt) {
  const text = prompt.trim();
  const lower = text.toLowerCase();
  const lines = text.split('\n').map((line) => line.trim()).filter(Boolean);
  const requiredPrefixes = ['type:', 'goal:', 'prompt:', 'chaos twist:', 'constraints:'];

  let format = 0;
  requiredPrefixes.forEach((prefix, index) => {
    if (lines[index]?.toLowerCase().startsWith(prefix)) {
      format += 4;
    }
  });
  if (lines.length === 5) {
    format += 6;
  }

  const chaosHits = countKeywordHits(lower, CHAOS_KEYWORDS);
  const rangeHits = countKeywordHits(lower, RANGE_KEYWORDS);
  const sentenceCount = text.split(/[.!?]+/).filter(Boolean).length;
  const weirdness = Math.min(34, chaosHits * 3 + Math.min(6, sentenceCount) + Math.min(4, (text.match(/,/g) || []).length));

  const range = Math.min(22, rangeHits * 2 + (lower.includes('prompt:') ? 5 : 0) + (lower.includes('type:') ? 3 : 0));

  let control = 18;
  if (text.length < 170) control -= 4;
  if (text.length > 950) control -= 4;
  if (lines.length !== 5) control -= 6;
  if (RESTRAINT_PENALTIES.some((phrase) => lower.includes(phrase))) control -= 6;
  if (lower.includes('```')) control -= 4;
  control = clampNumber(control, 0, 18, 12);

  const total = clampNumber(format + weirdness + range + control, 0, 100, 50);

  return {
    total,
    breakdown: {
      format,
      chaos: weirdness,
      range,
      control
    },
    summary: describeScore({ total, format, weirdness, range, control })
  };
}

async function generateWithModel({ apiKey, model, system, user, temperature, fetchImpl }) {
  const response = await fetchImpl('https://api.groq.com/openai/v1/chat/completions', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${apiKey}`
    },
    body: JSON.stringify({
      model,
      temperature,
      max_tokens: 460,
      top_p: 0.95,
      presence_penalty: 0.25,
      frequency_penalty: 0.18,
      messages: [
        { role: 'system', content: system },
        { role: 'user', content: user }
      ]
    })
  });

  const data = await response.json().catch(() => null);
  if (!response.ok) {
    const message = data?.error?.message || data?.error || `Groq request failed with ${response.status}`;
    throw new Error(message);
  }

  return data?.choices?.[0]?.message?.content || '';
}

function compareBattleResults(a, b) {
  if (a.status !== b.status) {
    return a.status === 'ok' ? -1 : 1;
  }
  if (a.status !== 'ok' || b.status !== 'ok') {
    return a.model.localeCompare(b.model);
  }
  return (
    b.score.total - a.score.total ||
    b.score.breakdown.chaos - a.score.breakdown.chaos ||
    b.score.breakdown.range - a.score.breakdown.range ||
    a.prompt.length - b.prompt.length
  );
}

function sanitizePrompt(prompt) {
  const cleaned = String(prompt || '')
    .replace(/^```[a-z]*\n?/i, '')
    .replace(/\n?```$/i, '')
    .replace(/<think>[\s\S]*?<\/think>/gi, '')
    .trim();

  const firstStructuredLine = cleaned.search(/^(type:|goal:|prompt:|chaos twist:|constraints:)/im);
  if (firstStructuredLine > 0) {
    return cleaned.slice(firstStructuredLine).trim();
  }

  return cleaned;
}

function countKeywordHits(lowerText, keywords) {
  return keywords.reduce((count, keyword) => count + (lowerText.includes(keyword) ? 1 : 0), 0);
}

function describeScore({ total, format, weirdness, range, control }) {
  const labels = [];
  if (format >= 20) labels.push('clean format');
  if (weirdness >= 22) labels.push('good chaos');
  if (range >= 13) labels.push('broad idea');
  if (control >= 14) labels.push('usable wording');
  if (!labels.length) labels.push('messy but alive');
  return `${total}/100. ${labels.join(', ')}.`;
}

function simplifyError(error) {
  return String(error?.message || error || 'Unknown error').slice(0, 220);
}

function buildBattleId(isoDate) {
  return `battle_${isoDate.replace(/[-:.TZ]/g, '').slice(0, 14)}`;
}

function chaosTone(level) {
  if (level < 25) return 'lightly weird';
  if (level < 50) return 'playfully strange';
  if (level < 75) return 'boldly surreal';
  return 'full goblin mode';
}

function pickLane(laneId) {
  if (laneId && laneId !== 'anything') {
    const found = PROMPT_LANES.find((lane) => lane.id === laneId);
    if (found) return found;
  }
  return pick(PROMPT_LANES);
}

function cleanText(value, maxLength) {
  return String(value || '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, maxLength);
}

function pick(items) {
  return items[Math.floor(Math.random() * items.length)];
}

function sample(items, count) {
  const pool = [...items];
  const chosen = [];
  while (pool.length && chosen.length < count) {
    const index = Math.floor(Math.random() * pool.length);
    chosen.push(pool.splice(index, 1)[0]);
  }
  return chosen;
}

function clampNumber(value, min, max, fallback) {
  const numeric = Number(value);
  if (!Number.isFinite(numeric)) return fallback;
  return Math.max(min, Math.min(max, numeric));
}

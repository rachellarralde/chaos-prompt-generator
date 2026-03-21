# Chaos Prompt Battleground

An arcade-style prompt arena where models fight by inventing the best prompt.

Instead of answering a task, each model gets the same weird brief and tries to invent a sharper, stranger, more usable prompt than the others. One round might turn into a coding challenge, the next an image prompt, the next a story seed, boss fight idea, fake ad campaign, or something else entirely.

No database. No heavy backend. Just a local file leaderboard and a fun battleground UI.

## Screenshots

### Desktop Arena

![Chaos Prompt Battleground desktop screenshot](docs/arena-home.png)

### Mobile Arena

![Chaos Prompt Battleground mobile screenshot](docs/arena-mobile.png)

## Why this exists

- Same round for every model
- Different prompt output from each model
- Auto scoring for format, chaos, range, and control
- Winner gets leaderboard points
- Results are saved to `data/leaderboard.json`

This means you can run it over and over and quickly see which model is best at inventing fun prompts.

## What it does

Each round:

1. Picks a random prompt lane, mission, vibe, audience, and wild card.
2. Sends the same battle brief to each model.
3. Gets back a five-line prompt from each one.
4. Scores the prompts.
5. Picks a winner.
6. Updates the local leaderboard file.

The models invent prompts like:

- coding prompts
- image prompts
- video prompts
- story prompts
- writing prompts
- roleplay prompts
- game design prompts
- marketing prompts
- music or audio prompts
- worldbuilding prompts

## Stack

- Frontend: [`index.html`](index.html)
- Local server: [`server.js`](server.js)
- Battle logic: [`lib/battle.js`](lib/battle.js)
- Leaderboard logic: [`lib/leaderboard.js`](lib/leaderboard.js)
- Local storage file: [`data/leaderboard.json`](data/leaderboard.json)

## Getting started

1. Clone the repo.
2. Copy `.env.example` to `.env`.
3. Add your Groq API key.
4. Start the app:

```bash
npm start
```

If port `3000` is busy:

```bash
PORT=3001 npm start
```

Then open:

- `http://localhost:3000`
- or `http://localhost:3001`

## Environment variables

| Variable | Purpose | Default |
| --- | --- | --- |
| `GROQ_API_KEY` | Groq API key | required |
| `RATE_LIMIT_MAX` | Requests allowed per window | `12` |
| `RATE_LIMIT_WINDOW_MS` | Window size in milliseconds | `60000` |
| `BATTLE_MODELS` | Comma-separated Groq model IDs | see `.env.example` |

## Leaderboard storage

- Saved locally in `data/leaderboard.json`
- No database is used
- Delete that file any time if you want a clean slate

## Notes

- The local Node server is the best way to run this if you want the leaderboard to persist.
- Netlify functions are included, but serverless storage is not reliable for permanent leaderboard history.

## Built for chaos

This project started as a more narrow prompt generator and was rebuilt into a broader prompt battleground with:

- random multi-model prompt battles
- a file-based leaderboard
- a playful arcade-style UI
- mixed prompt categories instead of one locked use case

If you want to make it even weirder, change the model lineup in `.env` with:

```bash
BATTLE_MODELS=model-a,model-b,model-c
```

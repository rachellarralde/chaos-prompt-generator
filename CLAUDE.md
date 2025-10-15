# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

**Chaos Prompt Generator** is a single-page web application for crafting cinematic Sora v2 video prompts. The app runs entirely client-side with a minimal Node.js proxy server that securely handles Groq API calls. Users adjust a "chaos slider" and cinematic controls (framing, lighting, audio) to generate AI-powered five-line prompts formatted for Sora video generation.

## Architecture

### Tech Stack
- **Frontend**: Vanilla JavaScript (no framework), single HTML file with embedded CSS and JS
- **Backend**: Node.js HTTP server (ES modules) with zero dependencies
- **AI**: Groq API (`mixtral-8x7b-32768` model) for prompt generation
- **Fallback**: Local JavaScript generator when Groq is unavailable

### Key Files
- [index.html](index.html) - Complete single-page app (HTML/CSS/JS embedded)
- [server.js](server.js) - Node HTTP server with `/api/prompt` endpoint and static file serving
- [package.json](package.json) - Minimal config (ES modules, single start script)

### Request Flow
1. User adjusts controls (subject, action, chaos level, camera/lighting settings)
2. Client builds system + user prompt, sends POST to `/api/prompt`
3. Server validates payload, applies rate limiting, proxies to Groq API
4. Groq returns five-line cinematic prompt (Camera/Scene/Chaos Beats/Audio/Constraints)
5. If Groq fails, client falls back to local generator using predefined pools

### Security & Rate Limiting
- **API Key Protection**: `GROQ_API_KEY` stored in `.env` (server-side only, never exposed to client)
- **Rate Limiting**: IP-based token bucket (default: 20 requests per 60s window)
- **Input Validation**:
  - Request body size limit: 1MB
  - System/user prompt max: 6000 chars each
  - JSON parsing with error handling
- **Path Traversal Protection**: Normalized paths in static file serving
- **Error Sanitization**: Groq API errors logged server-side, generic messages sent to client

## Development Commands

### Start Dev Server
```bash
npm start
# or
node server.js
```
Runs server on port 3000 (override with `PORT` env var). Access at `http://localhost:3000`.

### Environment Setup
```bash
cp .env.example .env
# Edit .env and add GROQ_API_KEY=your_key_here
```

## Prompt Engineering Details

### System Prompt Strategy
The app uses a fixed system prompt ([index.html:248-257](index.html#L248-L257)) that instructs Groq to:
- Act as "Chaos Director", a Sora v2 prompt engineer
- Output exactly five lines: `Camera:`, `Scene:`, `Chaos Beats:`, `Audio:`, `Constraints:`
- Scale imagination/energy based on chaos slider (0-100)
- Never include commentary or prefacing

### User Prompt Construction
Built dynamically from user inputs ([index.html:263-284](index.html#L263-L284)):
- Chaos level + tone mapping (grounded/playful/surreal/glitch carnival)
- Subject/action (with fallback to random pools)
- Camera framing + movement + lighting vibe
- Audio cue (user-selected or random)
- Temperature scaled from 0.55-0.9 based on chaos slider

### Local Fallback Generator
If Groq is unavailable, [localFallback()](index.html#L286-L304) generates prompts using:
- `POOLS.subjects` / `POOLS.actions` - Whimsical subject/action combos
- `PLACES` - Stylized location names
- `AUDIO_FALLBACKS` - Sound design cues
- `CONSTRAINT_SNIPPETS` - Production guardrails (shuffled per generation)
- Chaos-dependent adjectives and beat intensity

## Deployment Notes

### Netlify Deployment
To deploy on Netlify:
1. Convert [server.js](server.js) endpoint to Netlify function at `netlify/functions/prompt.js`
2. Serve [index.html](index.html) as static file
3. Set environment variables in Netlify UI:
   - `GROQ_API_KEY` (required)
   - `RATE_LIMIT_MAX` (optional, default: 20)
   - `RATE_LIMIT_WINDOW_MS` (optional, default: 60000)
4. Update fetch URL in [index.html:309](index.html#L309) to `/.netlify/functions/prompt`

### Production Considerations
- Rate limit settings should be tuned based on expected traffic
- Add `Access-Control-Allow-Origin` headers if serving from different domains
- Consider adding request logging/monitoring for Groq API usage
- Local fallback ensures app remains functional during API outages

## Code Style & Patterns

### No Build Step Philosophy
- Single HTML file with embedded styles/scripts for maximum portability
- Zero frontend dependencies (no npm packages client-side)
- Vanilla JS with modern features (async/await, fetch, ES modules on server)

### UI/UX Design
- Mobile-first responsive design with custom CSS (no frameworks)
- Gradient backgrounds with radial overlays for depth
- Border-driven aesthetic with rounded corners and box shadows
- Smooth focus states and hover effects on interactive elements
- Toast notifications for user feedback (copy/fallback alerts)

### Error Handling Strategy
- Server: Log detailed errors, return generic messages to client
- Client: Try Groq, catch failures, fall back to local generator seamlessly
- Rate limiting: Return 429 with friendly message before Groq call

## Important Context

### Chaos Slider Mechanics
The chaos slider ([index.html:165](index.html#L165)) affects:
1. **Tone mapping**: 0-25 = grounded, 25-50 = playful, 50-75 = surreal, 75-100 = glitch carnival
2. **Temperature**: Scales from 0.55 to 0.9 (higher chaos = more creative/random Groq output)
3. **Local fallback behavior**: Higher chaos adds wilder adjectives and dramatic "Chaos Beats"

### Five-Line Prompt Format
Every prompt must follow this exact structure:
```
Camera: [framing + camera move + lighting details]
Scene: [subject + action + environment + energy descriptors]
Chaos Beats: [1-2 dynamic visual twists or emergent moments]
Audio: [sound design or musical cues for the scene]
Constraints: [3-4 concise production guardrails ensuring realism]
```

### Groq API Configuration
- Model: `mixtral-8x7b-32768`
- Max tokens: 380
- Top-p: 0.95
- Frequency penalty: 0.2
- Presence penalty: 0.15
- Temperature: Dynamic (0.55-0.9 based on chaos slider)

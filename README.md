## Chaos Prompt Generator

Chaos Prompt Generator is a playful web tool for crafting cinematic Sora v2 video prompts. Move the chaos slider, drop in a subject and action, and the app pipes your creative brief through Groq’s `mixtral-8x7b-32768` model to produce a five-line prompt ready for Sora. Everything runs locally in the browser, with the API call proxied through a lightweight Node server so your Groq key stays server-side.

### Features
- **Chaos-driven prompts:** The slider tunes tone and temperature, amplifying the wildness of each prompt.
- **Cinematic controls:** Pick framing, camera movement, lighting vibe, and audio cues from curated dropdowns that match the reference aesthetic.
- **Groq-backed generation:** A tuned system/user prompt combo guides Groq to output consistent five-line prompts (`Camera`, `Scene`, `Chaos Beats`, `Audio`, `Constraints`).
- **Secure proxy:** `/api/prompt` runs through a Node server (or Netlify function) that reads `GROQ_API_KEY` from environment variables—no secrets in the client.
- **Graceful fallback:** If Groq is unreachable, a local generator still spits out on-brand prompts and surfaces a toast notification.

### Getting Started
1. Clone the repo and install dependencies (Node 18+ recommended):
   ```bash
   git clone https://github.com/rachellarralde/chaos-prompt-generator.git
   cd chaos-prompt-generator
   npm install
   ```
2. Copy `.env.example` to `.env`, then add your Groq key:
   ```bash
   cp .env.example .env
   # edit .env and set GROQ_API_KEY=...
   ```
3. Run the dev server:
   ```bash
   npm start
   ```
   Visit `http://localhost:3000` and try the controls.

### Deploying to Netlify
- Move `server.js` logic into a Netlify function (e.g., `netlify/functions/prompt.js`) and serve `index.html` as a static file.
- Set `GROQ_API_KEY`, `RATE_LIMIT_MAX`, and `RATE_LIMIT_WINDOW_MS` under Site Settings → Environment variables.
- Push to GitHub and connect the repo in Netlify; it will deploy automatically.

### Environment Variables
| Variable | Purpose | Default |
| --- | --- | --- |
| `GROQ_API_KEY` | Groq API key for prompt generation | _required_ |
| `RATE_LIMIT_MAX` | Requests allowed per window | `20` |
| `RATE_LIMIT_WINDOW_MS` | Window size in milliseconds | `60000` |

### Security Notes
- Rate limiting and payload validation guard `/api/prompt` (see `server.js`).
- Error responses hide Groq details; errors are logged server-side only.
- Keep `.env` out of version control; commit `.env.example` instead.

### License
MIT © 2024 Chaos Prompt Generator

// Netlify serverless function for Groq API proxy
const GROQ_API_KEY = process.env.GROQ_API_KEY;
const RATE_LIMIT_WINDOW_MS = Number(process.env.RATE_LIMIT_WINDOW_MS || 60_000);
const RATE_LIMIT_MAX = Number(process.env.RATE_LIMIT_MAX || 20);

// In-memory rate limiting (resets on cold starts)
const rateBucket = new Map();

export async function handler(event, context) {
  // Only allow POST requests
  if (event.httpMethod !== 'POST') {
    return {
      statusCode: 405,
      body: JSON.stringify({ error: 'Method Not Allowed' })
    };
  }

  // Check if API key is configured
  if (!GROQ_API_KEY) {
    console.error('[Groq] GROQ_API_KEY not configured');
    return {
      statusCode: 500,
      body: JSON.stringify({ error: 'Server not configured for AI generation' })
    };
  }

  // Parse request body
  let payload;
  try {
    payload = event.body ? JSON.parse(event.body) : {};
  } catch (err) {
    return {
      statusCode: 400,
      body: JSON.stringify({ error: 'Invalid JSON payload' })
    };
  }

  // Rate limiting
  const clientKey = getClientKey(event);
  if (isRateLimited(clientKey)) {
    return {
      statusCode: 429,
      body: JSON.stringify({ error: 'Too many requests. Please wait a moment and try again.' })
    };
  }

  // Validate payload
  const { system, user, temperature = 0.7 } = payload;
  if (typeof system !== 'string' || typeof user !== 'string' || !system.trim() || !user.trim()) {
    return {
      statusCode: 400,
      body: JSON.stringify({ error: 'System and user prompts are required' })
    };
  }
  if (system.length > 6000 || user.length > 6000) {
    return {
      statusCode: 413,
      body: JSON.stringify({ error: 'Prompt content too large' })
    };
  }

  // Call Groq API
  try {
    const groqRes = await fetch('https://api.groq.com/openai/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${GROQ_API_KEY}`
      },
      body: JSON.stringify({
        model: 'mixtral-8x7b-32768',
        temperature,
        max_tokens: 380,
        top_p: 0.95,
        frequency_penalty: 0.2,
        presence_penalty: 0.15,
        messages: [
          { role: 'system', content: system },
          { role: 'user', content: user }
        ]
      })
    });

    const data = await groqRes.json().catch(() => null);

    if (!groqRes.ok) {
      console.error('[Groq] API error', groqRes.status, data);
      return {
        statusCode: 502,
        body: JSON.stringify({ error: 'Unable to generate prompt right now' })
      };
    }

    const prompt = data?.choices?.[0]?.message?.content || '';
    return {
      statusCode: 200,
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({ prompt })
    };
  } catch (err) {
    console.error('[Groq] Request failed', err);
    return {
      statusCode: 502,
      body: JSON.stringify({ error: 'Unable to reach generation service' })
    };
  }
}

// Helper functions
function getClientKey(event) {
  // Try to get real IP from headers (Netlify sets these)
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

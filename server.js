#!/usr/bin/env node
import http from 'http';
import { readFile, stat } from 'fs/promises';
import { createReadStream } from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = __dirname;

await loadEnv();

const GROQ_API_KEY = process.env.GROQ_API_KEY;
if(!GROQ_API_KEY){
  console.warn('[Groq] Warning: GROQ_API_KEY is not defined. POST /api/prompt will respond with 500 errors.');
}

const RATE_LIMIT_WINDOW_MS = Number(process.env.RATE_LIMIT_WINDOW_MS || 60_000);
const RATE_LIMIT_MAX = Number(process.env.RATE_LIMIT_MAX || 20);
const rateBucket = new Map();

const MIME_TYPES = {
  '.html':'text/html; charset=utf-8',
  '.js':'application/javascript; charset=utf-8',
  '.mjs':'application/javascript; charset=utf-8',
  '.css':'text/css; charset=utf-8',
  '.json':'application/json; charset=utf-8',
  '.png':'image/png',
  '.jpg':'image/jpeg',
  '.jpeg':'image/jpeg',
  '.svg':'image/svg+xml',
  '.ico':'image/x-icon',
  '.txt':'text/plain; charset=utf-8'
};

const server = http.createServer(async (req,res)=>{
  const url = new URL(req.url, `http://${req.headers.host || 'localhost'}`);

  if(req.method === 'POST' && url.pathname === '/api/prompt'){
    return handlePromptRequest(req,res);
  }

  if(req.method === 'GET'){
    return serveStatic(url, res);
  }

  res.writeHead(405, {'Content-Type':'text/plain'});
  res.end('Method Not Allowed');
});

const PORT = Number(process.env.PORT || 3000);
server.listen(PORT, ()=>{
  console.log(`Chaos Prompt Lab listening on http://localhost:${PORT}`);
});

async function serveStatic(url, res){
  let pathname = decodeURIComponent(url.pathname);
  if(pathname === '/') pathname = '/index.html';

  const safePath = path.normalize(pathname).replace(/^(\.\.[/\\])+/, '');
  const fullPath = path.join(ROOT, safePath);

  try{
    const fileStat = await stat(fullPath);
    if(fileStat.isDirectory()){
      res.writeHead(403, {'Content-Type':'text/plain'});
      res.end('Directory access is forbidden');
      return;
    }
  }catch(err){
    res.writeHead(404, {'Content-Type':'text/plain'});
    res.end('Not found');
    return;
  }

  const ext = path.extname(fullPath);
  const contentType = MIME_TYPES[ext] || 'application/octet-stream';
  res.writeHead(200, {'Content-Type':contentType});
  createReadStream(fullPath).pipe(res);
}

async function handlePromptRequest(req,res){
  if(!GROQ_API_KEY){
    sendJson(res,500,{error:'Server not configured for AI generation'});
    return;
  }

  let body = '';
  for await (const chunk of req){
    body += chunk.toString();
    if(body.length > 1e6){
      sendJson(res,413,{error:'Request body too large'});
      return;
    }
  }

  let payload;
  try{
    payload = body? JSON.parse(body) : {};
  }catch(err){
    sendJson(res,400,{error:'Invalid JSON payload'});
    return;
  }

  const clientKey = rateLimitKey(req);
  if(isRateLimited(clientKey)){
    sendJson(res,429,{error:'Too many requests. Please wait a moment and try again.'});
    return;
  }

  const { system, user, temperature = 0.7 } = payload || {};
  if(typeof system !== 'string' || typeof user !== 'string' || !system.trim() || !user.trim()){
    sendJson(res,400,{error:'System and user prompts are required'});
    return;
  }
  if(system.length > 6000 || user.length > 6000){
    sendJson(res,413,{error:'Prompt content too large'});
    return;
  }

  try{
    const groqRes = await fetch('https://api.groq.com/openai/v1/chat/completions',{
      method:'POST',
      headers:{
        'Content-Type':'application/json',
        'Authorization':`Bearer ${GROQ_API_KEY}`
      },
      body:JSON.stringify({
        model:'mixtral-8x7b-32768',
        temperature,
        max_tokens:380,
        top_p:0.95,
        frequency_penalty:0.2,
        presence_penalty:0.15,
        messages:[
          {role:'system', content:system},
          {role:'user', content:user}
        ]
      })
    });

    const data = await groqRes.json().catch(()=>null);

    if(!groqRes.ok){
      console.error('[Groq] API error', groqRes.status, data);
      sendJson(res, 502, {error:'Unable to generate prompt right now'});
      return;
    }

    const prompt = data?.choices?.[0]?.message?.content || '';
    sendJson(res,200,{prompt});
  }catch(err){
    console.error('[Groq] Request failed', err);
    sendJson(res,502,{error:'Unable to reach generation service'});
  }
}

async function loadEnv(){
  try{
    const envRaw = await readFile(path.join(ROOT,'.env'),'utf8');
    for(const line of envRaw.split(/\r?\n/)){
      if(!line || line.trim().startsWith('#')) continue;
      const idx = line.indexOf('=');
      if(idx === -1) continue;
      const key = line.slice(0,idx).trim();
      const value = line.slice(idx+1).trim();
      if(key && !(key in process.env)){
        process.env[key] = value;
      }
    }
  }catch(err){
    // no .env file, ignore
  }
}

function sendJson(res,statusCode,payload){
  res.writeHead(statusCode, {'Content-Type':'application/json'});
  res.end(JSON.stringify(payload));
}

function rateLimitKey(req){
  return req.headers['x-forwarded-for']?.split(',')[0]?.trim() || req.socket.remoteAddress || 'unknown';
}

function isRateLimited(key){
  const now = Date.now();
  const bucket = rateBucket.get(key) || {count:0, expires: now + RATE_LIMIT_WINDOW_MS};

  if(now > bucket.expires){
    bucket.count = 0;
    bucket.expires = now + RATE_LIMIT_WINDOW_MS;
  }

  bucket.count += 1;
  rateBucket.set(key, bucket);

  return bucket.count > RATE_LIMIT_MAX;
}

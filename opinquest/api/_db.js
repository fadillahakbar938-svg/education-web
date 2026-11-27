// Shared database helper for Vercel Serverless Functions
// Supports Upstash Redis REST API (UPSTASH_REDIS_REST_* or KV_REST_API_*)
// Falls back to /tmp/opinquest_db.json if Redis env vars are not configured yet.

const fs = require('fs');

const REDIS_URL = process.env.UPSTASH_REDIS_REST_URL || process.env.KV_REST_API_URL || '';
const REDIS_TOKEN = process.env.UPSTASH_REDIS_REST_TOKEN || process.env.KV_REST_API_TOKEN || '';
const REDIS_KEY = 'opinquest:db';
const TMP_FILE = '/tmp/opinquest_db.json';

function hasRedis() {
  return Boolean(REDIS_URL && REDIS_TOKEN);
}

function emptyDB() {
  return { users: [], sessions: [], customQuestions: null };
}

function normalizeDB(parsed) {
  if (!parsed || typeof parsed !== 'object') return emptyDB();
  return {
    users: Array.isArray(parsed.users) ? parsed.users : [],
    sessions: Array.isArray(parsed.sessions) ? parsed.sessions : [],
    customQuestions: parsed.customQuestions || null
  };
}

async function readDB() {
  if (hasRedis()) {
    const res = await fetch(`${REDIS_URL}/get/${encodeURIComponent(REDIS_KEY)}`, {
      headers: { Authorization: `Bearer ${REDIS_TOKEN}` },
      cache: 'no-store'
    });
    if (!res.ok) {
      throw new Error(`Upstash Redis GET failed: ${res.status}`);
    }
    const json = await res.json();
    if (!json.result) return emptyDB();
    const parsed = typeof json.result === 'string' ? JSON.parse(json.result) : json.result;
    return normalizeDB(parsed);
  }

  try {
    if (fs.existsSync(TMP_FILE)) {
      return normalizeDB(JSON.parse(fs.readFileSync(TMP_FILE, 'utf8')));
    }
  } catch { /* ignore */ }
  return emptyDB();
}

async function writeDB(data) {
  const normalized = normalizeDB(data);
  if (hasRedis()) {
    const res = await fetch(`${REDIS_URL}/set/${encodeURIComponent(REDIS_KEY)}`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${REDIS_TOKEN}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify(JSON.stringify(normalized))
    });
    if (!res.ok) {
      throw new Error(`Upstash Redis SET failed: ${res.status}`);
    }
    return;
  }

  fs.writeFileSync(TMP_FILE, JSON.stringify(normalized, null, 2), 'utf8');
}

function sendJSON(res, status, payload) {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res.end(JSON.stringify(payload));
}

function parseBody(req) {
  if (req.body && typeof req.body === 'object') return Promise.resolve(req.body);
  if (typeof req.body === 'string') {
    return Promise.resolve(req.body ? JSON.parse(req.body) : {});
  }
  return new Promise((resolve, reject) => {
    let body = '';
    req.on('data', chunk => { body += chunk; });
    req.on('end', () => {
      try {
        resolve(body ? JSON.parse(body) : {});
      } catch (err) {
        reject(err);
      }
    });
    req.on('error', reject);
  });
}

module.exports = { hasRedis, readDB, writeDB, sendJSON, parseBody };

// Shared database helper for Vercel Serverless Functions
// Priority:
// 1. Supabase REST API (SUPABASE_URL + SUPABASE_SERVICE_ROLE_KEY / SUPABASE_ANON_KEY)
// 2. Upstash Redis REST API (UPSTASH_REDIS_REST_* or KV_REST_API_*)
// 3. Fallback to /tmp/opinquest_db.json

const fs = require('fs');

const SUPABASE_URL = (process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL || '').replace(/\/+$/, '');
const SUPABASE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_KEY || process.env.SUPABASE_ANON_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || '';
const SUPABASE_TABLE = 'opinquest_store';
const SUPABASE_ROW_ID = 'main';

const REDIS_URL = process.env.UPSTASH_REDIS_REST_URL || process.env.KV_REST_API_URL || '';
const REDIS_TOKEN = process.env.UPSTASH_REDIS_REST_TOKEN || process.env.KV_REST_API_TOKEN || '';
const REDIS_KEY = 'opinquest:db';
const TMP_FILE = '/tmp/opinquest_db.json';

function hasSupabase() {
  return Boolean(SUPABASE_URL && SUPABASE_KEY);
}

function hasRedis() {
  return Boolean(REDIS_URL && REDIS_TOKEN);
}

function getStorageType() {
  if (hasSupabase()) return 'supabase';
  if (hasRedis()) return 'upstash-redis';
  return 'temporary';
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
  if (hasSupabase()) {
    const res = await fetch(
      `${SUPABASE_URL}/rest/v1/${SUPABASE_TABLE}?id=eq.${SUPABASE_ROW_ID}&select=data`,
      {
        headers: {
          apikey: SUPABASE_KEY,
          Authorization: `Bearer ${SUPABASE_KEY}`
        },
        cache: 'no-store'
      }
    );
    if (!res.ok) {
      throw new Error(`Supabase GET failed: ${res.status} ${await res.text()}`);
    }
    const rows = await res.json();
    if (!Array.isArray(rows) || rows.length === 0) return emptyDB();
    return normalizeDB(rows[0].data);
  }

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

  if (hasSupabase()) {
    const res = await fetch(
      `${SUPABASE_URL}/rest/v1/${SUPABASE_TABLE}`,
      {
        method: 'POST',
        headers: {
          apikey: SUPABASE_KEY,
          Authorization: `Bearer ${SUPABASE_KEY}`,
          'Content-Type': 'application/json',
          Prefer: 'resolution=merge-duplicates,return=minimal'
        },
        body: JSON.stringify({
          id: SUPABASE_ROW_ID,
          data: normalized,
          updated_at: new Date().toISOString()
        })
      }
    );
    if (!res.ok) {
      throw new Error(`Supabase UPSERT failed: ${res.status} ${await res.text()}`);
    }
    return;
  }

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

module.exports = { hasSupabase, hasRedis, getStorageType, readDB, writeDB, sendJSON, parseBody };

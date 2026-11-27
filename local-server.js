const http = require('http');
const fs = require('fs');
const path = require('path');
const os = require('os');

const PORT = process.env.PORT || 3456;
const DIR = __dirname;
const DB_FILE = process.env.DB_FILE || path.join(DIR, 'database.json');

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.svg': 'image/svg+xml'
};

function readDB() {
  try {
    if (fs.existsSync(DB_FILE)) {
      const raw = fs.readFileSync(DB_FILE, 'utf8');
      const parsed = JSON.parse(raw);
      return {
        users: Array.isArray(parsed.users) ? parsed.users : [],
        sessions: Array.isArray(parsed.sessions) ? parsed.sessions : [],
        customQuestions: parsed.customQuestions || null
      };
    }
  } catch (err) {
    console.error('Error reading DB:', err);
  }
  return { users: [], sessions: [], customQuestions: null };
}

function writeDB(data) {
  fs.writeFileSync(DB_FILE, JSON.stringify(data, null, 2), 'utf8');
}

function sendJSON(res, status, payload) {
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store'
  });
  res.end(JSON.stringify(payload));
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    let body = '';
    req.on('data', chunk => {
      body += chunk;
      if (body.length > 5 * 1024 * 1024) {
        reject(new Error('Payload too large'));
      }
    });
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

function getLocalIPs() {
  const ips = [];
  const nets = os.networkInterfaces();
  for (const name of Object.keys(nets)) {
    for (const net of nets[name]) {
      if (net.family === 'IPv4' && !net.internal) {
        ips.push(net.address);
      }
    }
  }
  return ips;
}

const server = http.createServer(async (req, res) => {
  const urlPath = req.url.split('?')[0];

  // ---------- API ROUTES ----------
  if (urlPath.startsWith('/api/')) {
    try {
      if (urlPath === '/api/info' && req.method === 'GET') {
        return sendJSON(res, 200, { port: PORT, ips: getLocalIPs() });
      }

      if (urlPath === '/api/data' && req.method === 'GET') {
        return sendJSON(res, 200, readDB());
      }

      if (urlPath === '/api/data' && req.method === 'DELETE') {
        const db = readDB();
        db.users = [];
        db.sessions = [];
        writeDB(db);
        return sendJSON(res, 200, { ok: true });
      }

      if (urlPath === '/api/users' && req.method === 'POST') {
        const body = await readBody(req);
        const db = readDB();
        const players = Array.isArray(body.players) ? body.players : [];
        const now = new Date().toISOString();

        players.forEach(player => {
          const existing = db.users.find(u => u.name.toLowerCase() === player.toLowerCase());
          if (existing) {
            existing.lastPlayed = now;
            existing.totalSessions++;
            if (body.sessionId && !existing.sessions.includes(body.sessionId)) {
              existing.sessions.push(body.sessionId);
            }
          } else {
            db.users.push({
              id: 'user_' + Date.now() + '_' + Math.random().toString(36).substr(2, 5),
              name: player,
              avatar: body.avatar || '🦁',
              firstPlayed: now,
              lastPlayed: now,
              totalSessions: 1,
              sessions: body.sessionId ? [body.sessionId] : []
            });
          }
        });

        writeDB(db);
        return sendJSON(res, 200, { ok: true, users: db.users });
      }

      if (urlPath.startsWith('/api/users/') && req.method === 'DELETE') {
        const userId = decodeURIComponent(urlPath.replace('/api/users/', ''));
        const db = readDB();
        db.users = db.users.filter(u => u.id !== userId);
        writeDB(db);
        return sendJSON(res, 200, { ok: true });
      }

      if (urlPath === '/api/sessions' && req.method === 'POST') {
        const sessionData = await readBody(req);
        if (!sessionData || !sessionData.id) {
          return sendJSON(res, 400, { error: 'Missing session id' });
        }
        const db = readDB();
        const idx = db.sessions.findIndex(s => s.id === sessionData.id);
        if (idx >= 0) {
          db.sessions[idx] = sessionData;
        } else {
          db.sessions.push(sessionData);
        }
        writeDB(db);
        return sendJSON(res, 200, { ok: true });
      }

      if (urlPath === '/api/questions' && req.method === 'POST') {
        const body = await readBody(req);
        const db = readDB();
        db.customQuestions = body.customQuestions || null;
        writeDB(db);
        return sendJSON(res, 200, { ok: true });
      }

      if (urlPath === '/api/questions' && req.method === 'DELETE') {
        const db = readDB();
        db.customQuestions = null;
        writeDB(db);
        return sendJSON(res, 200, { ok: true });
      }

      return sendJSON(res, 404, { error: 'API route not found' });
    } catch (err) {
      console.error('API error:', err);
      return sendJSON(res, 500, { error: err.message });
    }
  }

  // ---------- STATIC FILES ----------
  const safeUrl = urlPath === '/' ? '/index.html' : urlPath;
  const filePath = path.join(DIR, safeUrl);
  if (!filePath.startsWith(DIR)) {
    res.writeHead(403);
    res.end('Forbidden');
    return;
  }

  fs.readFile(filePath, (err, data) => {
    if (err) {
      res.writeHead(404);
      res.end('Not found');
      return;
    }
    const ext = path.extname(filePath).toLowerCase();
    res.writeHead(200, { 'Content-Type': MIME[ext] || 'application/octet-stream' });
    res.end(data);
  });
});

// Listen on 0.0.0.0 so phones/other laptops on the same Wi-Fi can connect!
server.listen(PORT, '0.0.0.0', () => {
  console.log(`OPINQUEST server running:`);
  console.log(`  Local:   http://localhost:${PORT}`);
  getLocalIPs().forEach(ip => {
    console.log(`  Network: http://${ip}:${PORT}`);
  });
});

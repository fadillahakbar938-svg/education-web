const { readDB, writeDB, sendJSON, parseBody } = require('./_db');

module.exports = async function handler(req, res) {
  try {
    if (req.method !== 'POST') {
      return sendJSON(res, 405, { error: 'Method not allowed' });
    }

    const body = await parseBody(req);
    const db = await readDB();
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

    await writeDB(db);
    return sendJSON(res, 200, { ok: true, users: db.users });
  } catch (err) {
    console.error('API /api/users error:', err);
    return sendJSON(res, 500, { error: err.message });
  }
};

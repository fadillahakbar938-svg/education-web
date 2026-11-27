const { readDB, writeDB, sendJSON, parseBody } = require('./_db');

module.exports = async function handler(req, res) {
  try {
    if (req.method !== 'POST') {
      return sendJSON(res, 405, { error: 'Method not allowed' });
    }

    const sessionData = await parseBody(req);
    if (!sessionData || !sessionData.id) {
      return sendJSON(res, 400, { error: 'Missing session id' });
    }

    const db = await readDB();
    const idx = db.sessions.findIndex(s => s.id === sessionData.id);
    if (idx >= 0) {
      db.sessions[idx] = sessionData;
    } else {
      db.sessions.push(sessionData);
    }

    await writeDB(db);
    return sendJSON(res, 200, { ok: true });
  } catch (err) {
    console.error('API /api/sessions error:', err);
    return sendJSON(res, 500, { error: err.message });
  }
};

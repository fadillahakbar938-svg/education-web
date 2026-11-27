const { readDB, writeDB, sendJSON } = require('./_db');

module.exports = async function handler(req, res) {
  try {
    if (req.method === 'GET') {
      const db = await readDB();
      return sendJSON(res, 200, db);
    }

    if (req.method === 'DELETE') {
      const db = await readDB();
      db.users = [];
      db.sessions = [];
      await writeDB(db);
      return sendJSON(res, 200, { ok: true });
    }

    return sendJSON(res, 405, { error: 'Method not allowed' });
  } catch (err) {
    console.error('API /api/data error:', err);
    return sendJSON(res, 500, { error: err.message });
  }
};

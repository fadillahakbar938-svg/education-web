const { readDB, writeDB, sendJSON } = require('../_db');

module.exports = async function handler(req, res) {
  try {
    if (req.method !== 'DELETE') {
      return sendJSON(res, 405, { error: 'Method not allowed' });
    }

    const userId = decodeURIComponent((req.query && req.query.id) || req.url.split('/').pop().split('?')[0]);
    const db = await readDB();
    db.users = db.users.filter(u => u.id !== userId);
    await writeDB(db);
    return sendJSON(res, 200, { ok: true });
  } catch (err) {
    console.error('API /api/users/[id] error:', err);
    return sendJSON(res, 500, { error: err.message });
  }
};

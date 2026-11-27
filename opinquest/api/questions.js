const { readDB, writeDB, sendJSON, parseBody } = require('./_db');

module.exports = async function handler(req, res) {
  try {
    if (req.method === 'POST') {
      const body = await parseBody(req);
      const db = await readDB();
      db.customQuestions = body.customQuestions || null;
      await writeDB(db);
      return sendJSON(res, 200, { ok: true });
    }

    if (req.method === 'DELETE') {
      const db = await readDB();
      db.customQuestions = null;
      await writeDB(db);
      return sendJSON(res, 200, { ok: true });
    }

    return sendJSON(res, 405, { error: 'Method not allowed' });
  } catch (err) {
    console.error('API /api/questions error:', err);
    return sendJSON(res, 500, { error: err.message });
  }
};

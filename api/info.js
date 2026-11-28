const { getStorageType, sendJSON } = require('./_db');

module.exports = function handler(req, res) {
  return sendJSON(res, 200, {
    mode: 'vercel',
    storage: getStorageType(),
    port: null,
    ips: []
  });
};

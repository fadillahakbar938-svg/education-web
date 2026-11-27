const { hasRedis, sendJSON } = require('./_db');

module.exports = function handler(req, res) {
  return sendJSON(res, 200, {
    mode: 'vercel',
    storage: hasRedis() ? 'upstash-redis' : 'temporary',
    port: null,
    ips: []
  });
};

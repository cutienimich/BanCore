const express = require('express');
const router  = express.Router();
const fs      = require('fs');
const path    = require('path');

const { authenticate } = require('../middleware/auth');
const { success } = require('../utils/response');

const LOG_FILE = path.join(__dirname, '../../logs/combined.log');

router.get('/', authenticate, (req, res) => {
  const { limit = 50, level } = req.query;

  let entries = [];

  if (fs.existsSync(LOG_FILE)) {
    const raw = fs.readFileSync(LOG_FILE, 'utf8');
    const lines = raw.split('\n').filter(l => l.trim());

    entries = lines.map(line => {
      try { return JSON.parse(line); } catch { return null; }
    }).filter(Boolean);
  }

  // Fallback: generate from request log if combined.log is empty
  if (entries.length === 0) {
    entries = req.app.get('auditLog') || [];
  }

  if (level) entries = entries.filter(e => e.level === level);

  // Newest first
  entries = entries.reverse().slice(0, parseInt(limit));

  return success(res, {
    entries,
    total: entries.length,
  });
});

module.exports = router;

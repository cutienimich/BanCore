/**
 * apiKeyAdapter.js — manages developer API keys in apikeys.dat
 *
 * Format (fixed-width, 115 chars per line):
 * [0,32]   KEY
 * [32,20]  APP_ID
 * [52,24]  APP_NAME
 * [76,6]   STATUS  (ACTIVE / REVOKD)
 * [82,8]   CREATED_DT
 * [90,4]   CUST_ID  ← NEW: which customer owns this key
 * [94,21]  LABEL
 */

const fs   = require('fs');
const path = require('path');
const { v4: uuidv4 } = require('uuid');

const DATA_DIR  = path.join(__dirname, '../../legacy-data');
const KEYS_FILE = path.join(DATA_DIR, 'apikeys.dat');

const COLS = {
  KEY:        [0,  32],
  APP_ID:     [32, 20],
  APP_NAME:   [52, 24],
  STATUS:     [76, 6],
  CREATED_DT: [82, 8],
  CUST_ID:    [90, 4],
  LABEL:      [94, 21],
};

const fixed = (val, len) => {
  const s = String(val == null ? '' : val);
  return s.length >= len ? s.slice(0, len) : s + ' '.repeat(len - s.length);
};

const parseLine = (line) => {
  const rec = {};
  for (const [field, [start, len]] of Object.entries(COLS)) {
    rec[field] = line.substring(start, start + len).trimEnd();
  }
  return rec;
};

const readAll = () => {
  if (!fs.existsSync(KEYS_FILE)) return [];
  return fs.readFileSync(KEYS_FILE, 'utf8')
    .split('\n').filter(l => l.trim().length > 0)
    .map(parseLine);
};

const writeAll = (records) => {
  const lines = records.map(r =>
    fixed(r.KEY, 32) + fixed(r.APP_ID, 20) + fixed(r.APP_NAME, 24) +
    fixed(r.STATUS, 6) + fixed(r.CREATED_DT, 8) + fixed(r.CUST_ID, 4) +
    fixed(r.LABEL, 21)
  );
  fs.writeFileSync(KEYS_FILE, lines.join('\n') + '\n', 'utf8');
};

// ── Public methods ─────────────────────────────────────────────────────────

/** Validate API key — returns record or null */
const validateKey = (key) => {
  if (!key) return null;
  const rec = readAll().find(r => r.KEY === key.trim());
  if (!rec || rec.STATUS !== 'ACTIVE') return null;
  return rec;
};

/** Get all keys (admin) */
const getAllKeys = () => readAll();

/** Get keys belonging to a specific customer only */
const getKeysByCustomer = (custId) =>
  readAll().filter(r => r.CUST_ID === custId.toUpperCase());

/** Generate a new API key — always tied to a custId */
const generateKey = (appName, label, custId) => {
  const key     = 'bcs_live_' + uuidv4().replace(/-/g, '').slice(0, 16);
  const appId   = 'APP' + Date.now().toString().slice(-12);
  const today   = new Date().toISOString().slice(0, 10).replace(/-/g, '');
  const records = readAll();

  records.push({
    KEY:        key,
    APP_ID:     appId,
    APP_NAME:   (appName || 'unnamed').toUpperCase(),
    STATUS:     'ACTIVE',
    CREATED_DT: today,
    CUST_ID:    (custId || '').toUpperCase(),
    LABEL:      label || appName || 'New App',
  });

  writeAll(records);
  return { key, appId, appName, label, custId, createdAt: today };
};

/** Revoke a key — only if it belongs to the given custId (or admin) */
const revokeKey = (key, custId = null) => {
  const records = readAll();
  let found = false;
  const updated = records.map(r => {
    if (r.KEY !== key) return r;
    // If custId provided, ensure ownership
    if (custId && r.CUST_ID !== custId.toUpperCase()) return r;
    found = true;
    return { ...r, STATUS: 'REVOKD' };
  });
  if (!found) return false;
  writeAll(updated);
  return true;
};

module.exports = { validateKey, getAllKeys, getKeysByCustomer, generateKey, revokeKey };
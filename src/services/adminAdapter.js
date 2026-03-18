const fs   = require('fs');
const path = require('path');

const DATA_DIR   = path.join(__dirname, '../../legacy-data');
const ADMIN_FILE = path.join(DATA_DIR, 'admin.dat');

// admin.dat format (fixed-width):
// [0,20]  USERNAME
// [20,40] PASSWORD
// [40,46] STATUS
// [46,54] CREATED_DT
// [54,78] FULL_NAME

const readAll = () => {
  if (!fs.existsSync(ADMIN_FILE)) return [];
  return fs.readFileSync(ADMIN_FILE, 'utf8')
    .split('\n').filter(l => l.trim().length > 0)
    .map(line => ({
      USERNAME:   line.substring(0,  20).trimEnd(),
      PASSWORD:   line.substring(20, 40).trimEnd(),
      STATUS:     line.substring(40, 46).trimEnd(),
      CREATED_DT: line.substring(46, 54).trimEnd(),
      FULL_NAME:  line.substring(54, 78).trimEnd(),
    }));
};

const fetchAdminRecord = (username) => {
  const records = readAll();
  const rec = records.find(r => r.USERNAME.trim() === username.toLowerCase().trim());
  if (!rec || rec.STATUS !== 'ACTIVE') return null;
  return { ...rec };
};

module.exports = { fetchAdminRecord };
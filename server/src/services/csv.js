const ApiError = require('../utils/ApiError');

const FIELDS = ['name', 'provider', 'type', 'region', 'monthlyCost', 'cpuUsage', 'memoryUsage', 'attached', 'status'];
const REQUIRED = ['name', 'provider', 'type', 'region', 'monthlyCost'];
const MAX_ROWS = 500;

// Minimal CSV reader: comma separated, no quoted fields (documented limitation).
function parseCsv(text) {
  const lines = text.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  if (lines.length < 2) throw new ApiError(400, 'CSV needs a header row and at least one data row');
  if (lines.length - 1 > MAX_ROWS) throw new ApiError(400, `CSV is limited to ${MAX_ROWS} rows`);

  const headers = lines[0].split(',').map((h) => h.trim());
  const missing = REQUIRED.filter((h) => !headers.includes(h));
  if (missing.length) throw new ApiError(400, `Missing CSV columns: ${missing.join(', ')}`);

  return lines.slice(1).map((line, i) => {
    const cells = line.split(',').map((c) => c.trim());
    const row = { line: i + 2 };
    headers.forEach((h, idx) => {
      if (FIELDS.includes(h)) row[h] = cells[idx];
    });
    return row;
  });
}

function toResourceInput(row) {
  const optionalNumber = (v) => (v === undefined || v === '' ? null : Number(v));
  return {
    name: row.name,
    provider: (row.provider || '').toLowerCase(),
    type: (row.type || '').toLowerCase(),
    region: row.region,
    monthlyCost: Number(row.monthlyCost),
    cpuUsage: optionalNumber(row.cpuUsage),
    memoryUsage: optionalNumber(row.memoryUsage),
    attached: row.attached === undefined || row.attached === '' ? true : String(row.attached).toLowerCase() !== 'false',
    status: (row.status || 'running').toLowerCase(),
  };
}

module.exports = { parseCsv, toResourceInput };

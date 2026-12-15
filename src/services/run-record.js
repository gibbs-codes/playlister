// Records the outcome of the last all-venue update in data/last-run.json: venue ids, ok or not, and a short reason.
// No tokens, no playlist ids. The homelab music acceptance check reads it: any venue not ok = a stale playlist.
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DATA_DIR = () => process.env.CACHE_DATA_DIR || path.join(__dirname, '../../data');

export function writeLastRun(outcomes, durationSec, now = new Date()) {
  const rec = {
    finishedAt: now.toISOString(),
    durationSec,
    venues: outcomes.map(o => ({ id: o.id, name: o.name, ok: !!o.ok, reason: o.ok ? '' : String(o.reason || '').slice(0, 160) })),
  };
  const file = path.join(DATA_DIR(), 'last-run.json');
  fs.writeFileSync(file + '.tmp', JSON.stringify(rec, null, 2));
  fs.renameSync(file + '.tmp', file);                 // atomic: a reader never sees half a file
  return rec;
}

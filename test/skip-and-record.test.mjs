// Offline: no network, no Spotify, no Ollama. Run in the image with --network none.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const cfg = { id: 'x', name: 'Test Venue', scrapeUrl: 'http://invalid.test/', scrapingConfig: { type: 'songkick', artistSelector: 'strong' } };
const html = n => '<html>' + Array.from({ length: n }, (_, i) => `<strong>Band Number ${i}</strong>`).join('') + '</html>';

async function scraperWith(page) {
  const { default: VenueScraper } = await import('../src/scrapers/base.js');
  const s = new VenueScraper(); s.fetchHtml = async () => page; return s;
}

test('two or more artists parse normally', async () => {
  const r = await (await scraperWith(html(3))).scrapeVenue(cfg);
  assert.equal(r.artists.length, 3); assert.equal(r.skipped, undefined);
});

test('fewer than 2 artists: logged, skipped, and no LLM or network call is possible', async () => {
  for (const n of [0, 1]) {
    const r = await (await scraperWith(html(n))).scrapeVenue(cfg);
    assert.deepEqual(r.artists, []); assert.match(r.skipped, /need 2/);
  }
  assert.equal((await import('node:fs')).existsSync(new URL('../src/scrapers/llm-parser.js', import.meta.url).pathname), false, 'the parser module is gone');
});

test('writeLastRun records ok, skipped and failed venues without secrets', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'pl-')); process.env.CACHE_DATA_DIR = dir;
  const { writeLastRun } = await import(`../src/services/run-record.js?${Math.random()}`);
  const rec = writeLastRun([{ id: 'a', name: 'A', ok: true }, { id: 'b', name: 'B', ok: false, reason: 'Skipped: only 1 artist(s) parsed, need 2' }], 7, new Date('2026-12-20T02:05:00Z'));
  const onDisk = JSON.parse(fs.readFileSync(path.join(dir, 'last-run.json'), 'utf8'));
  assert.deepEqual(onDisk, rec); assert.equal(onDisk.venues[0].reason, ''); assert.match(onDisk.venues[1].reason, /Skipped/);
  assert.equal(fs.existsSync(path.join(dir, 'last-run.json.tmp')), false);
});

test('updateAllVenues writes the record, one entry per venue, failures included', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'pl-')); process.env.CACHE_DATA_DIR = dir; process.env.PLAYLISTER_VENUE_DELAY_MS = '0';
  const { default: PlaylistBuilder } = await import(`../src/services/playlist.js?${Math.random()}`);
  const b = new PlaylistBuilder();
  b.updateVenuePlaylist = async id => id === 'schubas' ? { success: false, message: 'Skipped: only 0 artist(s) parsed, need 2' } : id === 'metro-chicago' ? { success: false, venue: id, error: 'boom' } : { success: true, venue: id };
  const sum = await b.updateAllVenues();
  const rec = JSON.parse(fs.readFileSync(path.join(dir, 'last-run.json'), 'utf8'));
  assert.deepEqual(rec.venues.map(v => v.id), ['sleeping-village', 'beat-kitchen', 'schubas', 'metro-chicago', 'chop-shop']);
  assert.deepEqual(rec.venues.filter(v => !v.ok).map(v => v.id), ['schubas', 'metro-chicago']);
  assert.equal(sum.failed, 2);
});

import test from 'node:test';
import assert from 'node:assert/strict';
import { venues, getVenueConfig } from '../src/config/venues.js';

test('exactly five venues, and The Vic is not one of them', () => {
  assert.deepEqual(venues.map(v => v.id), ['sleeping-village', 'beat-kitchen', 'schubas', 'metro-chicago', 'chop-shop']);
  assert.ok(!venues.some(v => /vic/i.test(v.id) || /vic theatre/i.test(v.name)));
});
test('every venue has a name and a scrape URL', () => {
  for (const v of venues) { assert.ok(v.name && v.scrapeUrl, v.id); assert.equal(getVenueConfig(v.id).id, v.id); }
});

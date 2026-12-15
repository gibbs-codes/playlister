// node --test test/   (no network: spotifyRequest and createPlaylist are stubbed)
import test from 'node:test';
import assert from 'node:assert/strict';
import SpotifyAPIService from '../src/services/spotify-api.js';

function svc(requestImpl) {
  const cache = { venue: { playlistId: 'OLDID' }, updated: null,
    async getVenue() { return this.venue; }, async updateVenuePlaylist(v, id) { this.updated = id; } };
  const s = new SpotifyAPIService(cache);
  s.spotifyRequest = requestImpl; s.createdCount = 0;
  s.createPlaylist = async () => { s.createdCount++; return { id: 'NEWID' }; };
  return { s, cache };
}
const httpErr = (status) => Object.assign(new Error('x'), { response: { status } });

test('existing playlist is reused', async () => {
  const { s } = svc(async () => ({}));
  assert.equal(await s.getOrCreateVenuePlaylist('V', 'v'), 'OLDID'); assert.equal(s.createdCount, 0);
});
test('404 creates a new playlist and stores it', async () => {
  const { s, cache } = svc(async () => { throw httpErr(404); });
  assert.equal(await s.getOrCreateVenuePlaylist('V', 'v'), 'NEWID'); assert.equal(s.createdCount, 1); assert.equal(cache.updated, 'NEWID');
});
for (const st of [403, 429, 500, 503, undefined]) {
  test(`HTTP ${st} does NOT create a duplicate and keeps the stored ID`, async () => {
    const { s, cache } = svc(async () => { throw st ? httpErr(st) : Object.assign(new Error('boom'), { code: 'ECONNRESET' }); });
    await assert.rejects(() => s.getOrCreateVenuePlaylist('V', 'v'), /not creating a duplicate/);
    assert.equal(s.createdCount, 0); assert.equal(cache.updated, null);
  });
}
test('no stored ID creates one', async () => {
  const { s, cache } = svc(async () => ({})); cache.venue = {};
  assert.equal(await s.getOrCreateVenuePlaylist('V', 'v'), 'NEWID'); assert.equal(s.createdCount, 1);
});

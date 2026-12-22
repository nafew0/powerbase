import assert from 'node:assert/strict';
import { test } from 'node:test';
import { chunkedStore, decoded } from '../src/api/chunkedStore.ts';
import { accessFor, isOlder, type ProfileFacts } from '../src/session/access.ts';

const base: ProfileFacts = { role: 'user', member_status: 'pending', is_banned: false, ban_expires_at: null, invited_at: null, welcome_completed_at: null };
const now = Date.parse('2026-12-23T12:00:00Z');

test('access follows the membership', () => {
    assert.equal(accessFor(base, false, now), 'form');
    assert.equal(accessFor(base, true, now), 'waiting');
    assert.equal(accessFor({ ...base, member_status: 'declined' }, true, now), 'declined');
    assert.equal(accessFor({ ...base, member_status: 'approved' }, true, now), 'member');
    assert.equal(accessFor({ ...base, role: 'admin' }, false, now), 'member');
});
test('an invited member finishes the welcome first', () => {
    const invited = { ...base, member_status: 'approved' as const, invited_at: '2026-12-20T00:00:00Z' };
    assert.equal(accessFor(invited, false, now), 'welcome');
    assert.equal(accessFor({ ...invited, welcome_completed_at: '2026-12-21T00:00:00Z' }, false, now), 'member');
});
test('a ban wins until it expires', () => {
    const banned = { ...base, member_status: 'approved' as const, is_banned: true };
    assert.equal(accessFor(banned, true, now), 'paused');
    assert.equal(accessFor({ ...banned, ban_expires_at: '2026-12-24T00:00:00Z' }, true, now), 'paused');
    assert.equal(accessFor({ ...banned, ban_expires_at: '2026-12-22T00:00:00Z' }, true, now), 'member');
});
test('versions compare as numbers', () => {
    assert.ok(isOlder('0.9.0', '0.10.0'));
    assert.ok(isOlder('1.0', '1.0.1'));
    assert.ok(!isOlder('1.0.0', '1.0.0'));
    assert.ok(!isOlder('2.0.0', '1.9.9'));
    assert.ok(!isOlder('0.1.0', 'nonsense'));
});

function memory() {
    const map = new Map<string, string>();
    return { map, store: decoded(chunkedStore({ get: async k => map.get(k) ?? null, set: async (k, v) => { assert.ok(v.length <= 1800, 'part too long'); map.set(k, v); }, remove: async k => { map.delete(k); } })) };
}
test('a long session survives being split', async () => {
    const { map, store } = memory();
    const long = JSON.stringify({ token: 'a'.repeat(5000), name: 'মায়া 🥐' });
    await store.setItem('s', long);
    assert.equal(await store.getItem('s'), long);
    await store.setItem('s', 'short');
    assert.equal(await store.getItem('s'), 'short');
    assert.equal(map.size, 2, 'old parts are removed');
    await store.removeItem('s');
    assert.equal(map.size, 0);
    assert.equal(await store.getItem('s'), null);
});
test('an interrupted write reads as signed out', async () => {
    const { map, store } = memory();
    await store.setItem('s', 'x'.repeat(4000));
    map.delete('s.1');
    assert.equal(await store.getItem('s'), null);
});

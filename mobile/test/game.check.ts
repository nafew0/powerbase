import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { build } from '../scripts/sync-game.mjs';
import { lastSevenDays, ordinal, stepScreen } from '../src/features/me/words.ts';
import { nextPlace, rankMoves } from '../src/game/shared/board.ts';
import { ACHIEVEMENTS, CHECKLIST_STEPS, POINT_ACTIONS, type BoardRow, type WaitingReward } from '../src/game/shared/contract.ts';
import { RewardDirector } from '../src/game/shared/director.ts';
import { toCeremony, toEvents, withCeremony } from '../src/game/shared/moments.ts';
import type { RewardEvent } from '../src/game/shared/types.ts';

test('the reward rules are the web\'s, word for word', () => {
    const files = build();
    assert.ok(Object.keys(files).length >= 11);
    for (const [name, text] of Object.entries(files)) assert.equal(readFileSync(new URL(`../src/game/shared/${name}`, import.meta.url), 'utf8'), text, `${name}: run npm run sync-game`);
});

const waiting = (kind: string, key: string, points = 0, extra: object = {}): WaitingReward => ({ id: `${kind}-${key}-${points}`, kind, key, points, age: 1, details: {}, ...extra }) as unknown as WaitingReward;

test('every badge, step and point in the contract has a tier', () => {
    for (const key of Object.keys(ACHIEVEMENTS)) {
        const events = toEvents([waiting('achievement', key)], 1);
        assert.equal(events.length, 1, key);
        assert.ok(events[0].tier >= 3, key);
    }
    for (const step of CHECKLIST_STEPS) assert.equal(toEvents([waiting('step', step)], 1)[0]?.tier, 3, step);
    assert.ok(Object.keys(POINT_ACTIONS).length > 0);
    assert.equal(toEvents([waiting('points', 'comment_created', 3)], 0)[0].tier, 1);
});

test('each welcome step opens a page', () => {
    for (const step of CHECKLIST_STEPS) assert.match(stepScreen(step, 'abc'), /^\//);
    assert.equal(stepScreen('welcome_post_comment', 'abc'), '/post/abc');
    assert.equal(stepScreen('welcome_post_comment', null), '/');
});

test('places read as words', () => assert.deepEqual([1, 2, 3, 4, 11, 12, 13, 21, 102, 111].map(ordinal), ['1st', '2nd', '3rd', '4th', '11th', '12th', '13th', '21st', '102nd', '111th']));

test('seven days are New York days, and a day never shows less than nothing', () => {
    const days = lastSevenDays([{ points: 5, created_at: '2026-12-23T04:30:00Z' }, { points: 3, created_at: '2026-12-23T06:00:00Z' }, { points: -9, created_at: '2026-12-21T17:00:00Z' }], new Date('2026-12-23T18:00:00Z'));
    assert.deepEqual(days.map(day => day.points), [0, 0, 0, 0, 0, 5, 3]);
    assert.equal(days[6].label, 'Wed');
});

test('a full-screen moment waits while someone types, and closes before the next', t => {
    t.mock.timers.enable({ apis: ['setTimeout', 'setInterval', 'Date'] });
    const played: number[] = [];
    let typing = true;
    const director = new RewardDirector({ isTyping: () => typing, play: event => played.push(event.tier), join: () => undefined });
    director.start();
    director.add([{ tier: 1, points: 5 }, { tier: 4, title: 'First Voice', badge: 'gold' }] as unknown as RewardEvent[]);
    t.mock.timers.tick(6000);
    assert.deepEqual(played, [1]);
    typing = false;
    t.mock.timers.tick(3000);
    assert.deepEqual(played, [1, 4]);
    director.add([{ tier: 3, title: 'Done' }] as unknown as RewardEvent[]);
    t.mock.timers.tick(5000);
    assert.deepEqual(played, [1, 4]);
    director.closed();
    t.mock.timers.tick(3000);
    assert.deepEqual(played, [1, 4, 3]);
    director.stop();
});

const row = (user_id: string, rank: number, points: number, is_me = false) => ({ user_id, rank, points, is_me, display_name: `${user_id} Name`, avatar_url: null, badge: null, previous_rank: null }) as unknown as BoardRow;
test('the board knows who moved and what I need', () => {
    const before = [row('a', 1, 20), row('b', 2, 18), row('me', 3, 15, true)];
    const after = [row('a', 1, 20), row('me', 2, 19, true), row('b', 3, 18)];
    assert.equal(rankMoves(before, after).get('me'), 1);
    assert.equal(rankMoves(undefined, after).size, 0);
    assert.equal(nextPlace(after)?.ahead?.name, 'a Name');
});

test('the ceremony comes last and needs results', () => {
    assert.equal(toCeremony([], true), null);
    const points = toEvents([waiting('points', 'comment_created', 3)], 0);
    assert.deepEqual(withCeremony(points, null), points);
});

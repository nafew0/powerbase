import assert from 'node:assert/strict';
import { test } from 'node:test';
import { areasFor, EMPTY_ANSWERS, isReady, stepsFor, tradesFor, type Choices } from '../src/features/join/steps.ts';

const choices: Choices = {
    leagues: [{ id: 'e', name: 'ESMG', slug: 'esmg', description: null }, { id: 's', name: 'SFLBL', slug: 'sflbl', description: null }],
    trades: [{ id: 'v', name: 'Videographer', scope: 'regional' }, { id: 'c', name: 'CRM', scope: 'esmg' }, { id: 'o', name: 'Other', scope: 'all' }],
    markets: [{ id: 'mia', name: 'Miami', group_id: 's' }, { id: 'ww', name: 'Worldwide', group_id: 'e' }],
};
const names = (list: { name: string }[]) => list.map(item => item.name);

test('a buyer skips the trade step', () => assert.deepEqual(stepsFor('find', false), ['name', 'intent', 'leagues', 'value', 'heard', 'terms']));
test('a provider is asked for a trade and area', () => assert.ok(stepsFor('both', false).includes('work')));
test('invited people skip leagues and both questions', () => assert.deepEqual(stepsFor('offer', true), ['name', 'intent', 'work', 'terms']));
test('trades depend on the chosen leagues', () => {
    assert.deepEqual(names(tradesFor(choices, ['s'])), ['Videographer', 'Other']);
    assert.deepEqual(names(tradesFor(choices, ['e'])), ['CRM', 'Other']);
    assert.deepEqual(tradesFor(choices, []), []);
});
test('areas come only from leagues where the trade exists', () => {
    assert.deepEqual(areasFor(choices, ['e', 's'], 'v').map(g => g.league.name), ['SFLBL']);
    assert.deepEqual(areasFor(choices, ['e', 's'], 'o').map(g => names(g.areas)), [['Worldwide'], ['Miami']]);
    assert.deepEqual(areasFor(choices, ['e'], null), []);
});
test('each step checks its own answer', () => {
    const a = { ...EMPTY_ANSWERS };
    for (const step of stepsFor('both', false)) assert.equal(isReady(step, a), false, step);
    assert.ok(isReady('value', { ...a, value: 'x'.repeat(15) }));
    assert.ok(!isReady('value', { ...a, value: `${' '.repeat(20)}short` }));
    assert.ok(!isReady('value', { ...a, value: 'x'.repeat(501) }));
    assert.ok(!isReady('work', { ...a, trade: 'v' }));
});

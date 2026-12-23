import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { BuyerRequest, InterestedMember, ProviderRequest } from '../src/api/requests.ts';
import { screenFor } from '../src/features/inbox/links.ts';
import { buyerLine, dayTime, holderTime, nextOpening, peopleOn, providerLine, timeline } from '../src/features/requests/words.ts';

const person = (id: string, name: string) => ({ user_id: id, display_name: name }) as InterestedMember;
const at = (days: number, hours = 0) => new Date(2026, 11, 23 + days, 10 + hours, 20).toISOString();
const now = Date.parse(at(0, 6));
const base = { id: 'r', league: 'SFLBL', trade: 'Videographer', area: 'Miami', details: 'A short film', status: 'open' as const, with_holder: true, created_at: at(0), opens_at: at(1), closes_at: at(14) };
const buyer: BuyerRequest = { ...base, role: 'buyer', holder: { username: 'arif', display_name: 'Arif Khan', avatar_url: null }, interested: [], recommendation: null, follow_up: null, closed_at: null, close_reason: null, connected: false, connected_with: null };
const provider: ProviderRequest = { ...base, role: 'provider', can_answer: true, buyer: { display_name: 'Maya Reyes', avatar_url: null }, my_interest: null };

test('the ring empties over the 24 hours', () => {
    assert.deepEqual(holderTime(at(1), now), { value: 0.75, big: '18h', small: '0m', spoken: '18 hours and 0 minutes left' });
    assert.equal(holderTime(at(1), Date.parse(at(1)) - 90_000).big, '1m');
    assert.equal(holderTime(at(1), Date.parse(at(2))).value, 0);
});
test('days read as words', () => {
    assert.equal(dayTime(at(0), now), 'today at 10:20 AM');
    assert.equal(dayTime(at(1), now), 'tomorrow at 10:20 AM');
    assert.equal(dayTime(at(-1), now), 'yesterday at 10:20 AM');
    assert.equal(dayTime(at(3), now), 'on Saturday at 10:20 AM');
    assert.equal(dayTime(at(14), now), 'on January 6');
});
test('a buyer reads where the request stands', () => {
    assert.equal(buyerLine(buyer), 'Arif holds this badge and sees it first.');
    assert.equal(buyerLine({ ...buyer, interested: [person('a', 'Arif Khan')] }), 'Arif sees it first, and is interested.');
    assert.equal(buyerLine({ ...buyer, with_holder: false, interested: [person('a', 'Arif'), person('b', 'Rosa')] }), '2 people are interested.');
    assert.equal(buyerLine({ ...buyer, status: 'closed', close_reason: 'expired' }), 'Closed after 14 days.');
    assert.equal(buyerLine({ ...buyer, status: 'closed', close_reason: 'connected', connected: true, connected_with: 'Arif Khan' }), 'Closed. You connected with Arif Khan.');
});
test('a provider reads their own part', () => {
    assert.equal(providerLine(provider), 'Only you can see this now.');
    assert.equal(providerLine({ ...provider, with_holder: false }), 'Open until January 6.');
    assert.equal(providerLine({ ...provider, my_interest: { note: 'Yes', created_at: at(0) } }), 'You are interested. Now it is Maya’s turn.');
});
test('the steps follow the request', () => {
    assert.deepEqual(timeline(buyer, now).map(step => step.state), ['done', 'now', 'later', 'later']);
    assert.equal(timeline(buyer, now)[2].text, 'We ask if you talked to anyone on December 26');
    const open = { ...buyer, holder: null, with_holder: false, opens_at: at(0) };
    assert.deepEqual(timeline(open, now).map(step => step.state), ['done', 'now', 'later']);
    assert.match(timeline({ ...buyer, with_holder: false }, Date.parse(at(4)))[2].text, /December 30/);
    assert.equal(timeline({ ...buyer, with_holder: false, follow_up: 3 }, Date.parse(at(4)))[2].state, 'now');
});
test('each person is offered once, and the soonest opening counts', () => {
    const recommendation = { ...person('a', 'Arif'), recommended_by: 'Sara', recommended_at: at(0) };
    assert.deepEqual(peopleOn({ ...buyer, interested: [person('a', 'Arif'), person('b', 'Rosa')], recommendation }).map(p => p.user_id), ['a', 'b']);
    assert.equal(nextOpening([buyer, { ...base, opens_at: at(0, 9) }], now), Date.parse(at(0, 9)));
    assert.equal(nextOpening([{ ...base, with_holder: false }], now), null);
});
test('request alerts open the request', () => {
    const id = '38e7c45c-6394-4d7d-910b-94af2376ea38';
    assert.equal(screenFor(`/requests/${id}`), `/request/${id}`);
    assert.equal(screenFor('/requests?tab=for-me'), '/requests?tab=for-me');
    assert.equal(screenFor('/requests'), '/requests');
    assert.equal(screenFor('/requests/not-an-id'), null);
});

const { test } = require('node:test');
const assert = require('node:assert/strict');
const { sendPushes, checkReceipts, pushEnabled, startPush } = require('../dist/services/push.js');

function database({ jobs = [], tickets = [] } = {}) {
  const calls = [];
  const chain = (table, op, value) => {
    const call = { table, op, value, filters: [] }; calls.push(call);
    const link = new Proxy({}, { get: (_, name) => name === 'then'
      ? resolve => resolve({ data: op === 'select' ? tickets : null, error: null })
      : (...args) => { call.filters.push([name, ...args]); return link; } });
    return link;
  };
  return { calls, db: {
    rpc: async () => ({ data: jobs, error: null }),
    from: table => Object.fromEntries(['select', 'update', 'delete', 'upsert'].map(op => [op, value => chain(table, op, value)])),
  } };
}
const answer = data => async (url, init) => { answer.last = { url, body: JSON.parse(init.body), headers: init.headers }; return { ok: true, json: async () => ({ data }) }; };
const job = { id: 1, title: 'New message from Arif', body: null, link: '/messages/x', tokens: ['A', 'B'], badge: 3 };

test('off unless the setting is exactly true', () => {
  assert.equal(pushEnabled({}), false);
  assert.equal(pushEnabled({ PUSH_ENABLED: '1' }), false);
  assert.equal(pushEnabled({ PUSH_ENABLED: 'true' }), true);
  assert.doesNotThrow(startPush({}, {}));
});

test('sends to every phone, keeps the ticket and forgets a removed app', async () => {
  const { db, calls } = database({ jobs: [job] });
  const sent = await sendPushes(db, {}, answer([{ status: 'ok', id: 't1' }, { status: 'error', details: { error: 'DeviceNotRegistered' } }]));
  assert.equal(sent, 1);
  assert.deepEqual(answer.last.body.map(m => [m.to, m.title, m.badge, m.data.link, 'body' in m]), [['A', job.title, 3, '/messages/x', false], ['B', job.title, 3, '/messages/x', false]]);
  assert.equal(answer.last.headers.Authorization, undefined);
  assert.deepEqual(calls.map(c => `${c.op} ${c.table}`), ['update push_jobs', 'upsert push_tickets', 'delete device_tokens']);
  assert.deepEqual(calls[1].value, [{ id: 't1', token: 'A' }]);
  assert.deepEqual(calls[2].filters, [['in', 'token', ['B']]]);
});

test('a failed request leaves the job in the queue', async () => {
  const { db, calls } = database({ jobs: [job] });
  assert.equal(await sendPushes(db, {}, async () => { throw new Error('offline'); }), 0);
  assert.equal(await sendPushes(db, {}, async () => ({ ok: false, status: 503 })), 0);
  assert.deepEqual(calls, []);
});

test('receipts remove dead phones and wait for missing answers', async () => {
  const { db, calls } = database({ tickets: [{ id: 't1', token: 'A' }, { id: 't2', token: 'B' }, { id: 't3', token: 'C' }] });
  await checkReceipts(db, {}, answer({ t1: { status: 'ok' }, t2: { status: 'error', details: { error: 'DeviceNotRegistered' } } }));
  const removed = calls.filter(c => c.op === 'delete' && c.filters[0][0] === 'in').map(c => [c.table, c.filters[0][2]]);
  assert.deepEqual(removed, [['device_tokens', ['B']], ['push_tickets', ['t1', 't2']]]);
});

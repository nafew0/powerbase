const { test } = require('node:test');
const assert = require('node:assert/strict');
const { alertEmail } = require('../dist/services/alert-emails.js');
const { sendWaitingEmails, emailsEnabled } = require('../dist/services/notification-emails.js');
const { deleteWaitingFiles } = require('../dist/services/file-deletions.js');

const APP = 'http://localhost:5175';
const alert = { name: 'Maya Reyes', type: 'request_interest', title: 'Arif <b>Khan</b> is interested', message: 'Read & choose', link: '/requests/1' };

test('an alert email escapes member text and links into PowerBase only', () => {
  const mail = alertEmail(alert, APP);
  assert.equal(mail.subject, alert.title);
  assert.match(mail.html, /Arif &lt;b&gt;Khan/);
  assert.match(mail.html, /Read &amp; choose/);
  assert.match(mail.html, /href="http:\/\/localhost:5175\/requests\/1"/);
  assert.match(mail.text, /settings\?tab=notifications/);
  assert.doesNotMatch(alertEmail({ ...alert, link: '//evil.test/x' }, APP).html, /evil/);
  assert.doesNotMatch(alertEmail({ ...alert, link: 'https://evil.test' }, APP).html, /evil/);
});

test('a chat email never holds the message', () => {
  const mail = alertEmail({ ...alert, type: 'new_message', title: 'New message from Arif', message: 'my secret' }, APP);
  assert.doesNotMatch(mail.html + mail.text, /secret/);
});

test('a warning is always sent and says so, without a switch that does not exist', () => {
  const mail = alertEmail({ ...alert, type: 'moderation_notice' }, APP);
  assert.match(mail.html, /always sent/);
  assert.doesNotMatch(mail.html, /Choose which emails/);
});

test('sends what is waiting and returns what failed', async () => {
  const waiting = [{ id: 'a', email: 'a@example.test' }, { id: 'b', email: 'b@example.test' }, { id: 'c', email: 'c@real.example' }];
  const returned = []; const sent = [];
  const db = { rpc: async (name, args) => name === 'claim_notification_emails' ? { data: waiting, error: null } : (returned.push(args.p_id), { error: null }) };
  const mailer = { ready: () => true, allowed: email => email.endsWith('@example.test'), send: async mail => { sent.push(mail.id); return mail.id === 'a'; } };
  assert.deepEqual(await sendWaitingEmails(db, mailer), { sent: 1, failed: 1 });
  assert.deepEqual(sent, ['a', 'b']);
  assert.deepEqual(returned, ['b']);
  assert.deepEqual(await sendWaitingEmails(db, { ...mailer, ready: () => false }), { sent: 0, failed: 0 });
  assert.equal(emailsEnabled({}), true);
  assert.equal(emailsEnabled({ NOTIFICATION_EMAILS: 'false' }), false);
});

function fileDatabase(rows) {
  const log = [];
  const chain = (op, value) => new Proxy({}, { get: (_, name) => name === 'then' ? resolve => resolve({ data: op === 'select' ? rows : null, error: null }) : (...args) => { if (name === 'eq') log.push([op, args[1], value]); return chain(op, value); } });
  return { log, db: { from: () => Object.fromEntries(['select', 'update', 'delete'].map(op => [op, value => chain(op, value)])) } };
}
const me = 'users/11111111-1111-4111-8111-111111111111/';

test('deletes the whole folder, page by page, and keeps what the community uses', async () => {
  const { db, log } = fileDatabase([{ id: 7, prefix: me, keep: [`${me}groups/g/videos/v.mp4`], also: ['users/other/messages/m.jpg', '../etc'], attempts: 0 }]);
  const deleted = [];
  const s3 = { send: async command => {
    if (command.input.Delete) { deleted.push(...command.input.Delete.Objects.map(item => item.Key)); return {}; }
    return command.input.ContinuationToken ? { Contents: [{ Key: `${me}business/2.jpg` }] }
      : { Contents: [{ Key: `${me}images/1.jpg` }, { Key: `${me}groups/g/videos/v.mp4` }], IsTruncated: true, NextContinuationToken: 'n' };
  } };
  assert.equal(await deleteWaitingFiles(db, s3, 'bucket'), 3);
  assert.deepEqual(deleted.sort(), ['users/other/messages/m.jpg', `${me}business/2.jpg`, `${me}images/1.jpg`].sort());
  assert.deepEqual(log, [['delete', 7, undefined]]);
});

test('a storage outage or a strange folder deletes nothing and tries again later', async () => {
  for (const [prefix, send] of [[me, async () => { throw new Error('down'); }], ['users/', async () => { throw new Error('must not be asked'); }]]) {
    const { db, log } = fileDatabase([{ id: 8, prefix, keep: [], also: [], attempts: 2 }]);
    assert.equal(await deleteWaitingFiles(db, { send }, 'bucket'), 0);
    assert.equal(log[0][0], 'update');
    assert.equal(log[0][2].attempts, 3);
  }
});

// P10: every route of the API, who may use it, and what it does with a hostile
// request. The real server runs here (dist/index.js) against a stand-in for Supabase
// and for the storage, so no database is needed. Build first: npm run build:server.
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const { spawn } = require('node:child_process');

// Every route in the source, with who may call it. A route that is not listed fails
// the first test until someone has decided and added it.
//   open: anyone   key: a secret header   member: approved   admin   superadmin
const ROUTES = {
  'account DELETE /account': 'own account', 'account GET /mfa/status': 'own account',
  'backup GET /download/:filename': 'admin', 'backup GET /file/:filename': 'admin', 'backup GET /list': 'admin', 'backup POST /automated': 'key', 'backup POST /trigger': 'admin',
  'health GET /': 'open',
  'invites POST /': 'admin', 'invites POST /revoke': 'admin', 'join POST /review': 'admin', 'qr POST /': 'admin',
  'moderation GET /': 'open', 'requests GET /': 'open', // both only answer 501
  'notifications GET /status': 'admin', 'notifications POST /process-emails': 'key',
  'password-reset POST /change-password': 'member', 'password-reset POST /request-reset': 'open', 'password-reset POST /reset-password': 'open',
  'password-reset POST /validate-token': 'open', 'password-reset POST /verify-password': 'member',
  'site-settings GET /': 'open', 'site-settings GET /manifest.webmanifest': 'open', 'site-settings POST /upload': 'superadmin', 'site-settings PUT /': 'superadmin',
  'upload GET /content/:encodedKey': 'member', 'upload GET /public/:encodedKey': 'open', 'upload GET /stream/:encodedKey': 'signed link', 'upload GET /ticket/:encodedKey': 'member',
  'upload POST /delete': 'member', 'upload POST /file': 'member',
};
// Not mounted in version 1, or only in development. Their own tests are Roost's.
const HIDDEN = ['activation-api', 'live-room', 'stripe-api', 'stripe-webhook', 'email-preview'];

const id = n => `${String(n).repeat(8)}-1111-4111-8111-111111111111`;
const PEOPLE = {
  maya: { id: id(1), role: 'user', member_status: 'approved' },
  noah: { id: id(2), role: 'user', member_status: 'approved' }, // runs the group below
  jules: { id: id(3), role: 'user', member_status: 'pending' },
  rory: { id: id(4), role: 'user', member_status: 'declined' },
  ben: { id: id(5), role: 'user', member_status: 'approved', is_banned: true },
  rosa: { id: id(6), role: 'user', member_status: 'approved', two_factor_enabled: true },
  // The second step is on, but the profile does not know it yet.
  imani: { id: id(7), role: 'user', member_status: 'approved', factors: [{ id: 'f', factor_type: 'totp', status: 'verified' }] },
  omar: { id: id(8), role: 'moderator', member_status: 'approved' },
  sara: { id: id(9), role: 'admin', member_status: 'approved' },
};
const GROUP = '22222222-2222-4222-8222-222222222222';
const SECRET = 'service-key-for-tests';
let stand, app, base, standUrl; const stored = []; const calls = []; let log = '';

function standIn(req, res) {
  const url = new URL(req.url, 'http://x'); const chunks = [];
  req.on('data', chunk => chunks.push(chunk));
  req.on('end', () => {
    const body = Buffer.concat(chunks).toString('latin1');
    calls.push({ method: req.method, path: url.pathname, query: url.search, body });
    const send = (status, value) => { res.writeHead(status, { 'content-type': 'application/json' }); res.end(JSON.stringify(value)); };
    if (url.pathname.startsWith('/s3/')) {
      if (req.method === 'PUT') { stored.push({ key: decodeURIComponent(url.pathname.slice(4)), type: req.headers['content-type'] }); res.writeHead(200, { etag: '"1"' }); return res.end(); }
      if (req.method === 'GET' && url.pathname.endsWith('there.jpg')) { res.writeHead(200, { 'content-type': 'image/jpeg', 'content-length': '3' }); return res.end('jpg'); }
      res.writeHead(404, { 'content-type': 'application/xml' }); return res.end('<Error><Code>NoSuchKey</Code></Error>');
    }
    if (url.pathname === '/auth/v1/user') {
      const person = PEOPLE[(req.headers.authorization || '').split('.')[1]];
      return person ? send(200, { id: person.id, email: 'x@example.test', factors: person.factors ?? [] }) : send(401, { msg: 'invalid JWT' });
    }
    if (url.pathname === '/auth/v1/token') return send(400, { error: 'invalid_grant', error_description: 'Invalid login credentials' });
    const one = (req.headers.accept || '').includes('vnd.pgrst.object');
    const rows = list => one ? (list.length ? send(200, list[0]) : send(406, { code: 'PGRST116', message: 'no rows' })) : send(200, list);
    if (url.pathname === '/rest/v1/profiles') return rows(Object.values(PEOPLE).filter(p => url.searchParams.get('id') === `eq.${p.id}`).map(p => ({ is_banned: false, two_factor_enabled: false, ...p })));
    if (url.pathname === '/rest/v1/group_members') {
      const group = url.searchParams.get('group_id');
      return rows(url.searchParams.get('user_id') === `eq.${PEOPLE.noah.id}` && (!group || group === `eq.${GROUP}`) ? [{ id: 'm' }] : []);
    }
    if (url.pathname === '/rest/v1/content_reports') return rows(url.searchParams.get('snapshot')?.includes('/messages/reported-there.jpg') ? [{ id: 'r' }] : []);
    if (url.pathname === '/rest/v1/rpc/get_user_id_by_email') return setTimeout(() => rows(body.includes('here@example.test') ? [{ id: PEOPLE.maya.id, email: 'here@example.test' }] : []), 250);
    return rows([]);
  });
}
// The part in the middle is what the server reads the level from.
const bearer = (name, aal) => {
  if (!name) return {};
  const payload = aal ? Buffer.from(JSON.stringify({ aal })).toString('base64url') : name;
  if (aal) PEOPLE[payload] = PEOPLE[name];
  return { authorization: `Bearer h.${payload}.s` };
};
async function call(method, url, { as, aal, body, headers = {}, form } = {}) {
  const res = await fetch(base + url, { method, redirect: 'manual', headers: { ...bearer(as, aal), ...(body !== undefined ? { 'content-type': 'application/json' } : {}), ...headers }, body: form ?? (body === undefined ? undefined : JSON.stringify(body)) });
  const text = await res.text(); let json; try { json = JSON.parse(text); } catch { json = text; }
  return { status: res.status, json, headers: res.headers };
}
const file = (folder, { type = 'image/jpeg', size = 10, name = 'a.jpg' } = {}) => { const form = new FormData(); form.append('folder', folder); form.append('file', new Blob([Buffer.alloc(size)], { type }), name); return form; };
const key = value => Buffer.from(value).toString('base64url');

async function start(env = {}) {
  const probe = http.createServer(); await new Promise(done => probe.listen(0, '127.0.0.1', done)); const port = probe.address().port; await new Promise(done => probe.close(done));
  const child = spawn(process.execPath, [path.join(__dirname, '../dist/index.js')], { cwd: __dirname, env: { PATH: process.env.PATH, PORT: String(port), NODE_ENV: 'production', ALLOWED_ORIGINS: 'https://powerbase.example', FRONTEND_URL: 'https://powerbase.example',
    PUBLIC_API_URL: 'https://api.powerbase.example', SUPABASE_URL: standUrl, SUPABASE_SECRET_KEY: SECRET, AWS_S3_BUCKET: 'uploads', AWS_ACCESS_KEY_ID: 'a', AWS_SECRET_ACCESS_KEY: 'b', S3_ENDPOINT: `${standUrl}/s3`,
    BACKUP_SECRET_TOKEN: 'backup-key', NOTIFICATIONS_API_KEY: 'mail-key', ...env } });
  let out = ''; child.stdout.on('data', d => { out += d; }); child.stderr.on('data', d => { out += d; });
  for (let i = 0; i < 300 && !out.includes('Server running'); i++) await new Promise(done => setTimeout(done, 100));
  assert.match(out, /Server running/, out);
  return { child, url: `http://127.0.0.1:${port}`, output: () => out };
}

before(async () => {
  stand = http.createServer(standIn); await new Promise(done => stand.listen(0, '127.0.0.1', done));
  standUrl = `http://127.0.0.1:${stand.address().port}`;
  // Each group of tests below counts on its own limit, so this one trusts the test's address.
  app = await start(); base = app.url;
});
after(() => { app?.child.kill(); stand?.closeAllConnections(); stand?.close(); });
let visitor = 0; const from = () => ({ 'x-forwarded-for': `10.0.0.${++visitor}` });

test('every route in the source has been reviewed', () => {
  const folder = path.join(__dirname, '../src/routes'); const found = [];
  for (const name of fs.readdirSync(folder)) {
    const file = name.replace('.ts', ''); if (HIDDEN.includes(file)) continue;
    const source = fs.readFileSync(path.join(folder, name), 'utf8');
    for (const match of source.matchAll(/\b\w*[rR]outer\.(get|post|put|patch|delete|all)\(\s*'([^']+)'/g)) found.push(`${file} ${match[1].toUpperCase()} ${match[2]}`);
  }
  assert.deepEqual(found.sort(), Object.keys(ROUTES).sort());
  const index = fs.readFileSync(path.join(__dirname, '../src/index.ts'), 'utf8');
  assert.deepEqual([...index.matchAll(/app\.(get|post|put|patch|delete|all)\(/g)].length, 0, 'no route is defined outside src/routes');
  for (const [flag, mount] of [['payments', 'stripeApiRouter'], ['payments', 'stripeWebhookRouter'], ['activations', 'activationApiRouter'], ['liveRoom', 'liveRoomRouter']])
    assert.match(index, new RegExp(`if \\(SERVER_FEATURES\\.${flag}\\)[^;]*${mount}`), `${mount} is mounted only with its flag`);
});

const SAMPLES = [
  ['admin', 'GET', '/api/backup/list'], ['admin', 'POST', '/api/backup/trigger', {}], ['admin', 'GET', '/api/backup/download/backup-1.sql.gz'], ['admin', 'GET', '/api/backup/file/backup-1.sql.gz'],
  ['admin', 'POST', '/api/invites', {}], ['admin', 'POST', '/api/invites/revoke', {}], ['admin', 'POST', '/api/join/review', {}], ['admin', 'POST', '/api/qr', {}], ['admin', 'GET', '/api/notifications/status'],
  ['superadmin', 'PUT', '/api/site-settings', { site_name: 'x' }], ['superadmin', 'POST', '/api/site-settings/upload', {}],
  ['key', 'POST', '/api/backup/automated', {}], ['key', 'POST', '/api/notifications/process-emails', {}],
  ['member', 'GET', `/api/upload/content/${key('users/x/messages/a.jpg')}`], ['member', 'GET', `/api/upload/ticket/${key('users/x/messages/a.jpg')}`], ['member', 'POST', '/api/upload/delete', { key: `users/${id(9)}/a.jpg` }],
];
for (const [who, method, url, body] of SAMPLES) test(`${method} ${url.slice(0, 40)} is for: ${who}`, async () => {
  for (const as of [undefined, 'nobody', 'jules', 'rory', 'ben', 'rosa', 'imani', 'maya', 'omar', ...(who === 'superadmin' || who === 'key' ? ['sara'] : [])]) {
    const { status } = await call(method, url, { as, body, headers: from() });
    assert.ok(status === 401 || status === 403, `${as ?? 'a visitor'} got ${status}`);
  }
  if (who === 'admin') { const { status } = await call(method, url, { as: 'sara', body, headers: from() }); assert.ok(status !== 401 && status !== 403, `an admin got ${status}`); }
});

test('someone with a second step needs it here too, also before the profile knows', async () => {
  for (const as of ['rosa', 'imani']) {
    assert.equal((await call('GET', '/api/requests', { as, headers: from() })).json.code, 'MFA_REQUIRED');
    assert.equal((await call('GET', '/api/requests', { as, aal: 'aal2', headers: from() })).status, 501);
  }
});

test('an upload is refused before the file is read', async () => {
  const { hostname, port } = new URL(base);
  const answer = await new Promise((resolve, reject) => {
    const req = http.request({ hostname, port, path: '/api/upload/file', method: 'POST', headers: { 'content-type': 'multipart/form-data; boundary=b', 'content-length': 90 * 1024 * 1024, ...from() } }, res => { resolve(res.statusCode); req.destroy(); });
    req.on('error', reject); req.setTimeout(5000, () => { req.destroy(); resolve('it waited for the whole file'); });
    req.write('--b\r\nContent-Disposition: form-data; name="file"; filename="a.jpg"\r\nContent-Type: image/jpeg\r\n\r\n'); // and then nothing
  });
  assert.equal(answer, 401);
});

test('what a member can upload, and where', async () => {
  const send = (as, folder, options) => call('POST', '/api/upload/file', { as, form: file(folder, options), headers: from() });
  stored.length = 0;
  const good = await send('maya', 'messages');
  assert.equal(good.status, 201); assert.match(good.json.publicUrl, /^private:users\/11111111-/);
  assert.equal((await send('maya', 'images')).status, 201);
  // The public folders are for pictures. They were a file host for anyone.
  for (const type of ['application/pdf', 'application/zip', 'video/mp4', 'text/markdown']) assert.equal((await send('maya', 'images', { type })).status, 400, type);
  for (const type of ['text/html', 'image/svg+xml', 'application/javascript', 'application/xhtml+xml', '']) assert.equal((await send('maya', 'messages', { type })).status, 400, type);
  for (const folder of ['../x', 'images/../../users/x', 'branding', `groups/${GROUP}/other`, 'users/x', 'IMAGES', 'images ']) assert.equal((await send('maya', folder)).status, 400, folder);
  assert.equal((await send('maya', 'messages', { size: 11 * 1024 * 1024 })).status, 413, 'a member sends pictures up to 10 MB');
  assert.equal((await send('maya', 'avatars/11111111-1111-4111-8111-111111111111', { size: 6 * 1024 * 1024 })).status, 413);
  await send('maya', 'messages', { name: '../../../evil/<b>.html' });
  assert.match(stored.at(-1).key, /^uploads\/users\/11111111-1111-4111-8111-111111111111\/messages\/\d+-[0-9a-f-]{36}-[A-Za-z0-9._-]+$/);
});

test('course files come from the people who run the group', async () => {
  const send = (as, folder, options) => call('POST', '/api/upload/file', { as, form: file(folder, options), headers: from() });
  const video = { type: 'video/mp4', size: 12 * 1024 * 1024 }; const pdf = { type: 'application/pdf' };
  assert.equal((await send('maya', `groups/${GROUP}/documents`, pdf)).status, 403);
  assert.equal((await send('noah', `groups/${GROUP}/documents`, pdf)).status, 201);
  assert.equal((await send('noah', `groups/${GROUP}/videos`, video)).status, 201);
  assert.equal((await send('noah', `groups/${id(7)}/documents`, pdf)).status, 403, 'and not in another group');
  assert.equal((await send('sara', `groups/${GROUP}/videos`, video)).status, 201, 'an admin in every group');
  assert.equal((await send('maya', `groups/${GROUP}/posts`)).status, 201, 'photos for a post stay open to members');
});

test('someone who waits for approval uploads only their own photo', async () => {
  const send = (folder, options) => call('POST', '/api/upload/file', { as: 'jules', form: file(folder, options), headers: from() });
  assert.equal((await send(`avatars/${PEOPLE.jules.id}`)).status, 201);
  assert.equal((await send(`avatars/${PEOPLE.maya.id}`)).status, 403);
  assert.equal((await send('images')).status, 403);
  assert.equal((await send(`avatars/${PEOPLE.jules.id}`, { type: 'application/pdf' })).status, 403);
});

test('one member cannot fill the memory or the storage', async () => {
  const answers = await Promise.all(Array.from({ length: 12 }, () => call('POST', '/api/upload/file', { as: 'omar', form: file('messages', { size: 2 * 1024 * 1024 }), headers: from() })));
  assert.ok(answers.some(a => a.status === 429), 'some of twelve at once wait');
  assert.ok(answers.some(a => a.status === 201), 'the others arrive');
  assert.equal((await call('POST', '/api/upload/file', { as: 'omar', form: file('messages'), headers: from() })).status, 201, 'and afterwards it works again');
  let last; for (let i = 0; i < 80; i++) last = (await call('POST', '/api/upload/file', { as: 'omar', form: file('messages'), headers: from() })).status;
  assert.equal(last, 429, 'eighty in a quarter of an hour');
});

test('public pictures: only the public folders, and no way out of them', async () => {
  const read = value => call('GET', `/api/upload/public/${key(value)}`, { headers: from() });
  const good = await read(`users/${id(1)}/images/there.jpg`);
  assert.equal(good.status, 200); assert.equal(good.headers.get('x-content-type-options'), 'nosniff'); assert.match(good.headers.get('cache-control'), /immutable/);
  for (const value of [`users/${id(1)}/messages/there.jpg`, `users/${id(1)}/images/../messages/there.jpg`, `users/${id(1)}/business/there.jpg`, 'backups/there.jpg', '/etc/passwd', `users/${id(1)}/groups/${GROUP}/posts/there.jpg`]) assert.equal((await read(value)).status, 404, value);
  const missing = await read(`users/${id(1)}/images/gone.jpg`);
  assert.equal(missing.status, 404); assert.equal(missing.headers.get('cache-control'), 'no-store', 'a missing picture is not remembered for a year');
});

test('an admin opens files, but a chat photo only when it was reported', async () => {
  const read = (as, name) => call('GET', `/api/upload/content/${key(`users/${PEOPLE.maya.id}/${name}`)}`, { as, headers: from() });
  assert.equal((await read('sara', `groups/${GROUP}/posts/there.jpg`)).status, 200);
  assert.equal((await read('sara', 'messages/there.jpg')).status, 403);
  assert.equal((await read('sara', 'messages/reported-there.jpg')).status, 200);
  assert.equal((await read('noah', 'messages/reported-there.jpg')).status, 403, 'a report opens it for nobody else');
});

test('a video link works for one video until it ends', async () => {
  const video = `users/${PEOPLE.noah.id}/groups/${GROUP}/videos/there.jpg`;
  const ticket = await call('GET', `/api/upload/ticket/${key(video)}`, { as: 'noah', headers: from() });
  assert.equal(ticket.status, 200);
  const link = new URL(ticket.json.url); const open = (pathname, search) => call('GET', pathname + search, { headers: from() });
  assert.equal((await open(link.pathname, link.search)).status, 200);
  const e = link.searchParams.get('e'), s = link.searchParams.get('s');
  assert.ok(Number(e) - Date.now() <= 3 * 60 * 60_000);
  assert.equal((await open(link.pathname, `?e=${Number(e) + 1}&s=${s}`)).status, 403, 'not longer');
  assert.equal((await open(link.pathname, `?e=1&s=${s}`)).status, 403);
  assert.equal((await open(`/api/upload/stream/${key(video + 'x')}`, link.search)).status, 403, 'not another file');
  assert.equal((await open(link.pathname, `?e=${e}&s=`)).status, 403);
  assert.equal((await open(link.pathname, `?e=${e}&e=9&s=${s}`)).status, 403);
  assert.equal((await call('GET', `/api/upload/ticket/${key(video)}`, { as: 'maya', headers: from() })).status, 403, 'a member without the lesson gets no link');
});

test('a password reset says the same, at the same moment, for every address', async () => {
  const ask = async email => { const began = performance.now(); const answer = await call('POST', '/api/auth/request-reset', { body: { email }, headers: from() }); return { ...answer, ms: performance.now() - began }; };
  const nobody = await ask('nobody@example.test'); const somebody = await ask('here@example.test');
  assert.equal(nobody.status, 200); assert.deepEqual(nobody.json, somebody.json);
  assert.ok(nobody.ms < 200 && somebody.ms < 200, `the answer waited for the lookup: ${nobody.ms}, ${somebody.ms}`);
  await new Promise(done => setTimeout(done, 600));
  assert.doesNotMatch(app.output(), /@example\.test/, 'no address in the log');
});

test('a reset link is taken in one step, so it works once', async () => {
  calls.length = 0;
  assert.equal((await call('POST', '/api/auth/reset-password', { body: { token: 'x', password: 'long-enough-1' }, headers: from() })).status, 400);
  const first = calls.find(c => c.path === '/rest/v1/password_reset_tokens');
  assert.equal(first.method, 'PATCH'); assert.match(first.query, /used_at=is\.null/); assert.match(first.query, /expires_at=gt\./);
});

test('limits count per address, and a made-up address does not help', async () => {
  // One proxy stands in front in production: only the last address, which it adds, counts.
  const guess = i => call('POST', '/api/auth/validate-token', { body: { token: 'x' }, headers: { 'x-forwarded-for': `1.2.3.${i}, 9.9.9.9` } });
  const answers = []; for (let i = 0; i < 13; i++) answers.push((await guess(i)).status);
  assert.deepEqual([answers[0], answers[12]], [200, 429]);
  // The web and the phone app read `error` from every refusal.
  const refused = await guess(13);
  assert.match(typeof refused.json === 'object' ? refused.json.error : JSON.parse(refused.text ?? refused.body).error, /^Too many/);
});

test('errors, headers and other sites', async () => {
  const bad = await call('POST', '/api/upload/delete', { as: 'maya', headers: { 'content-type': 'application/json', ...from() }, form: '{bad' });
  assert.deepEqual([bad.status, bad.json], [400, { error: 'Malformed request body' }]);
  assert.equal((await call('POST', '/api/auth/request-reset', { body: { email: 'a'.repeat(1_200_000) }, headers: from() })).status, 413);
  const evil = await call('GET', '/api/health', { headers: { origin: 'https://evil.test', ...from() } });
  assert.equal(evil.headers.get('access-control-allow-origin'), null);
  assert.equal(evil.headers.get('x-powered-by'), null);
  assert.match(evil.headers.get('content-security-policy'), /object-src 'none'/);
  assert.equal((await call('GET', '/api/health', { headers: { origin: 'https://powerbase.example', ...from() } })).headers.get('access-control-allow-origin'), 'https://powerbase.example');
  for (const url of ['/api/email-preview', '/api/stripe/x', '/api/activations/x', '/api/live-room/x', '/api/webhooks/stripe', '/.env', '/api/nothing']) assert.equal((await call('GET', url, { headers: from() })).status, 404, url);
});

test('the email previews need development by name, and a broken database is not described', async () => {
  const forgotten = await start({ NODE_ENV: '', SUPABASE_URL: 'http://127.0.0.1:9' });
  try {
    assert.equal((await fetch(`${forgotten.url}/api/email-preview`)).status, 404);
    const health = await fetch(`${forgotten.url}/api/health`); const text = await health.text();
    assert.equal(health.status, 503); assert.doesNotMatch(text, /127\.0\.0\.1|fetch|Supabase|error/i);
  } finally { forgotten.child.kill(); }
});

test('the same routes with files on this machine (STORAGE_DIR)', async () => {
  const dir = fs.mkdtempSync(path.join(require('node:os').tmpdir(), 'pb-files-'));
  const own = await start({ STORAGE_DIR: dir, STORAGE_MIN_FREE_GB: '0', AWS_S3_BUCKET: '', AWS_ACCESS_KEY_ID: '', AWS_SECRET_ACCESS_KEY: '', S3_ENDPOINT: '' });
  const ask = (url, as, options = {}) => fetch(own.url + url, { ...options, headers: { ...bearer(as), ...from(), ...options.headers } });
  try {
    stored.length = 0;
    const up = await (await ask('/api/upload/file', 'maya', { method: 'POST', body: file('images', { size: 5000 }) })).json();
    const address = new URL(up.publicUrl).pathname;
    const seen = await ask(address);
    assert.deepEqual([seen.status, seen.headers.get('content-type'), (await seen.arrayBuffer()).byteLength], [200, 'image/jpeg', 5000]);
    assert.match(seen.headers.get('cache-control'), /immutable/);
    assert.equal(stored.length, 0, 'nothing went to S3');
    const chat = await (await ask('/api/upload/file', 'maya', { method: 'POST', body: file('messages') })).json();
    assert.equal((await ask(`/api/upload/public/${key(chat.key)}`)).status, 404, 'a private file has no public address');
    assert.equal((await ask(`/api/upload/content/${key(chat.key)}`)).status, 401);
    assert.equal((await ask(`/api/upload/content/${key(chat.key)}`, 'omar')).status, 403);
    for (const bad of ['branding/../users/x', 'branding//x', 'branding/%00', 'branding/none.png']) assert.equal((await ask(`/api/upload/public/${key(bad)}`)).status, 404, bad);
    const remove = as => ask('/api/upload/delete', as, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ key: up.key }) });
    assert.equal((await remove('omar')).status, 403);
    assert.equal((await remove('maya')).status, 200);
    assert.equal((await ask(address)).status, 404);
  } finally { own.child.kill(); fs.rmSync(dir, { recursive: true, force: true }); }
});

const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { PutObjectCommand, GetObjectCommand, DeleteObjectCommand, DeleteObjectsCommand, ListObjectsV2Command } = require('@aws-sdk/client-s3');
const { createDiskStorage, readRange } = require('../dist/lib/disk-storage.js');
const { deleteWaitingFiles } = require('../dist/services/file-deletions.js');

const ME = 'users/11111111-1111-4111-8111-111111111111/';
let parent, root, store;
before(() => { parent = fs.mkdtempSync(path.join(os.tmpdir(), 'pb-disk-')); root = path.join(parent, 'files'); store = createDiskStorage(root, 0); });
after(() => fs.rmSync(parent, { recursive: true, force: true }));

const put = (Key, text = 'hello world', ContentType = 'image/png') => store.send(new PutObjectCommand({ Bucket: 'uploads', Key, Body: Buffer.from(text), ContentType }));
const get = async (Key, Range) => { const got = await store.send(new GetObjectCommand({ Bucket: 'uploads', Key, Range })); const parts = []; for await (const part of got.Body) parts.push(part); return { ...got, text: Buffer.concat(parts).toString() }; };
const list = async Prefix => (await store.send(new ListObjectsV2Command({ Bucket: 'uploads', Prefix }))).Contents.map(item => item.Key).sort();
const status = code => error => error.$metadata?.httpStatusCode === code;

test('a file comes back whole, with its type, and a new version replaces it', async () => {
  await put(`${ME}images/a.png`);
  const got = await get(`${ME}images/a.png`);
  assert.deepEqual([got.text, got.ContentType, got.ContentLength, got.ContentRange], ['hello world', 'image/png', 11, undefined]);
  await put(`${ME}images/a.png`, 'new', 'image/webp');
  assert.deepEqual([(await get(`${ME}images/a.png`)).text, (await get(`${ME}images/a.png`)).ContentType], ['new', 'image/webp']);
  await put(`${ME}images/empty`, ''); assert.equal((await get(`${ME}images/empty`)).text, '');
});

test('parts of a file, as a video player asks for them', async () => {
  await put(`${ME}v.mp4`, '0123456789');
  for (const [range, text, header] of [['bytes=0-3', '0123', 'bytes 0-3/10'], ['bytes=4-', '456789', 'bytes 4-9/10'], ['bytes=-2', '89', 'bytes 8-9/10'], ['bytes=5-99', '56789', 'bytes 5-9/10'], ['bytes=-99', '0123456789', 'bytes 0-9/10']]) {
    const got = await get(`${ME}v.mp4`, range);
    assert.deepEqual([got.text, got.ContentRange, got.ContentLength], [text, header, text.length], range);
  }
  for (const range of ['bytes=10-', 'bytes=7-3', 'bytes=-0']) await assert.rejects(get(`${ME}v.mp4`, range), status(416), range);
  assert.equal(readRange('bytes=-', 10), null);
});

test('no key reaches outside the folder', async () => {
  fs.writeFileSync(path.join(parent, 'secret'), 'secret');
  for (const Key of ['../secret', '../../secret', `${ME}../../../../secret`, '/etc/passwd', 'a//b', 'a/./b', 'a/', '', '..', 'a\\..\\b', 'a\0b', undefined]) {
    await assert.rejects(put(Key), status(400), `put ${Key}`); await assert.rejects(get(Key), status(400), `get ${Key}`);
    await assert.rejects(store.send(new DeleteObjectCommand({ Bucket: 'uploads', Key })), status(400), `delete ${Key}`);
  }
  await assert.rejects(store.send(new ListObjectsV2Command({ Bucket: 'uploads', Prefix: '../' })), status(400));
  assert.equal(fs.readFileSync(path.join(parent, 'secret'), 'utf8'), 'secret');
  assert.throws(() => createDiskStorage('files', 0), /full path/);
});

test('what is missing is missing, and a folder is not a file', async () => {
  await put(`${ME}images/b.png`);
  for (const Key of [`${ME}none`, `${ME}images`, `${ME}images/b.png/c`]) {
    await assert.rejects(get(Key), status(404), Key);
    await store.send(new DeleteObjectCommand({ Bucket: 'uploads', Key }));
  }
  assert.equal((await get(`${ME}images/b.png`)).text, 'hello world');
});

test('uploads stop before the disk is full, and leave nothing behind', async () => {
  const full = createDiskStorage(path.join(parent, 'full'), Number.MAX_SAFE_INTEGER);
  await assert.rejects(full.send(new PutObjectCommand({ Bucket: 'uploads', Key: 'a', Body: Buffer.from('x') })), status(507));
  assert.deepEqual(fs.readdirSync(path.join(parent, 'full')), []);
});

test('deleting an account removes its files, keeps what must stay, and touches nobody else', async () => {
  const other = ME.replaceAll('1', '2');
  for (const Key of [`${ME}images/a.png`, `${ME}messages/keep.png`, `${ME}groups/g/posts/x.png`, `${other}images/a.png`]) await put(Key);
  const done = [];
  const db = { from: () => ({ select: () => ({ lte: () => ({ order: () => ({ limit: async () => ({ data: [{ id: 1, prefix: ME, keep: [`${ME}messages/keep.png`], also: [], attempts: 0 }] }) }) }) }), delete: () => ({ eq: async (_c, id) => { done.push(id); return {}; } }) }) };
  await deleteWaitingFiles(db, store, 'uploads');
  assert.deepEqual(done, [1]);
  assert.deepEqual(await list(ME), [`${ME}messages/keep.png`]);
  assert.deepEqual(await list(other), [`${other}images/a.png`]);
  assert.deepEqual(await list('users/33333333-3333-4333-8333-333333333333/'), []);
  assert.equal(fs.existsSync(path.join(root, 'uploads.types', ME, 'images/a.png')), false);
  assert.equal((await store.send(new DeleteObjectsCommand({ Bucket: 'uploads', Delete: { Objects: [{ Key: '../x' }] } }))).Errors.length, 1);
});

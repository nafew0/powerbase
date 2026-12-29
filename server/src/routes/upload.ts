import { Router, type Request, type RequestHandler, type Response } from 'express';
import { DeleteObjectCommand, GetObjectCommand, PutObjectCommand } from '@aws-sdk/client-s3';
import multer from 'multer';
import crypto from 'crypto';
import { z } from 'zod';
import { bucketName, s3Client } from '../lib/storage.js';
import { createUserScopedClient, supabaseAdmin } from '../lib/supabase.js';

export const uploadRouter = Router();

const ALLOWED_IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/gif', 'image/webp'];
const ALLOWED_TYPES = new Set([
  ...ALLOWED_IMAGE_TYPES,
  'video/mp4', 'video/webm', 'video/quicktime', 'application/pdf', 'application/msword',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document', 'text/markdown', 'text/x-markdown',
  'application/zip', 'application/x-zip-compressed', 'application/x-rar-compressed', 'application/vnd.rar', 'application/x-7z-compressed',
]);
const ALLOWED_FOLDER = /^(images|videos|documents|uploads|messages|business|activations\/products|avatars\/[a-f0-9-]{36}|groups\/[a-f0-9-]{36}\/(documents|posts|videos))$/;
// Lesson videos. Not WebM: iPhones cannot play it.
const VIDEO_TYPES = ['video/mp4', 'video/quicktime'];
const LESSON_VIDEO_KEY = /^users\/([a-f0-9-]{36})\/groups\/([a-f0-9-]{36})\/videos\/[A-Za-z0-9._-]+$/;
// Photos on a member's business profile (P4): private, readable once the profile shows them.
const BUSINESS_PHOTO_KEY = /^users\/[a-f0-9-]{36}\/business\/[A-Za-z0-9._-]+$/;
const CHAT_PHOTO_KEY = /^users\/[a-f0-9-]{36}\/messages\//;
const PUBLIC_FOLDER = /^(images|avatars\/)/;
// Course files and lesson videos, uploaded by the people who run the group.
const MANAGED_FOLDER = /^groups\/([a-f0-9-]{36})\/(documents|videos)$/;
const MAX_FILE_SIZE = 100 * 1024 * 1024;
const MAX_IMAGE_SIZE = 10 * 1024 * 1024;
const receiver = (fileSize: number) => multer({
  storage: multer.memoryStorage(),
  limits: { fileSize, files: 1, fields: 2, parts: 3 },
}).single('file');
// Members send pictures. Course files and videos come from people who run a group.
const receivePicture = receiver(MAX_IMAGE_SIZE);
const receiveFile = receiver(MAX_FILE_SIZE);

async function authenticateUser(req: Request) {
  const header = req.headers.authorization;
  if (!header?.startsWith('Bearer ')) return null;
  const { data, error } = await supabaseAdmin.auth.getUser(header.slice(7));
  return error ? null : data.user;
}

const bearer = (req: Request) => (req.headers.authorization ?? '').slice(7);

function cleanKeyPart(value: string) {
  return value.replace(/[^a-zA-Z0-9._-]/g, '_').slice(-180);
}

function encodeKey(key: string) {
  return Buffer.from(key, 'utf8').toString('base64url');
}

function decodeKey(value: string) {
  return Buffer.from(value, 'base64url').toString('utf8');
}

function publicFileUrl(req: Request, key: string) {
  const configured = process.env.PUBLIC_API_URL?.replace(/\/+$/, '');
  const origin = configured || `${req.protocol}://${req.get('host')}`;
  return `${origin}/api/upload/public/${encodeKey(key)}`;
}

// The file waits in memory, so who sends it is checked before the first byte is read,
// and one member sends a few at a time.
const MAX_AT_ONCE = 5;
const MAX_PER_QUARTER = 80;
const sending = new Map<string, number>();
const recent = new Map<string, { count: number; until: number }>();
setInterval(() => { for (const [id, entry] of recent) if (entry.until < Date.now()) recent.delete(id); }, 60_000).unref();

const mayUpload: RequestHandler = async (req, res, next) => {
  const user = await authenticateUser(req);
  if (!user) return res.status(401).json({ error: 'Authentication required' });
  let seen = recent.get(user.id);
  if (!seen || seen.until < Date.now()) recent.set(user.id, seen = { count: 0, until: Date.now() + 15 * 60_000 });
  const now = sending.get(user.id) ?? 0;
  if (now >= MAX_AT_ONCE || ++seen.count > MAX_PER_QUARTER) return res.status(429).json({ error: 'Too many uploads at once. Wait a moment and try again.' });
  sending.set(user.id, now + 1);
  res.once('close', () => {
    const left = (sending.get(user.id) ?? 1) - 1;
    if (left > 0) sending.set(user.id, left); else sending.delete(user.id);
  });
  res.locals.uploader = user.id;
  const { data: runsGroup } = res.locals.adminId ? { data: true } : await supabaseAdmin.from('group_members')
    .select('id').eq('user_id', user.id).in('role', ['admin', 'moderator']).limit(1).maybeSingle();
  return (runsGroup ? receiveFile : receivePicture)(req, res, next);
};

async function managesGroup(userId: string, groupId: string) {
  const { data } = await supabaseAdmin.from('group_members').select('id').eq('group_id', groupId).eq('user_id', userId).in('role', ['admin', 'moderator']).maybeSingle();
  return Boolean(data);
}

async function streamObject(key: string, res: Response) {
  const object = await s3Client.send(new GetObjectCommand({ Bucket: bucketName, Key: key }));
  if (object.ContentType) res.type(object.ContentType);
  if (object.ContentLength !== undefined) res.setHeader('Content-Length', object.ContentLength.toString());
  res.setHeader('X-Content-Type-Options', 'nosniff');
  const body = object.Body as (NodeJS.ReadableStream & { destroy?: () => void }) | undefined;
  if (!body || typeof (body as { pipe?: unknown }).pipe !== 'function') throw new Error('Storage returned an unreadable body');
  // A visitor who leaves early must not keep the file open.
  body.on('error', () => res.destroy());
  res.on('close', () => body.destroy?.());
  body.pipe(res);
}

uploadRouter.post('/file', mayUpload, async (req, res) => {
  const user = { id: res.locals.uploader as string };
  if (!req.file) return res.status(400).json({ error: 'A file is required' });
  const folder = String(req.body.folder || 'uploads');
  if (res.locals.avatarOnly && (folder !== `avatars/${user.id}` || !ALLOWED_IMAGE_TYPES.includes(req.file.mimetype))) return res.status(403).end();
  if (!ALLOWED_FOLDER.test(folder)) return res.status(400).json({ error: 'Invalid upload folder' });
  if (!ALLOWED_TYPES.has(req.file.mimetype)) return res.status(400).json({ error: `File type not allowed: ${req.file.mimetype}` });
  if (folder.endsWith('/videos') && !VIDEO_TYPES.includes(req.file.mimetype)) return res.status(400).json({ error: 'Upload an MP4 or MOV video. WebM does not play on iPhones.' });
  // Anyone with the address can open these, so they hold pictures and nothing else.
  if (PUBLIC_FOLDER.test(folder) && !ALLOWED_IMAGE_TYPES.includes(req.file.mimetype)) return res.status(400).json({ error: 'Upload a JPG, PNG, GIF or WebP picture' });
  const managed = MANAGED_FOLDER.exec(folder);
  if (managed && !res.locals.adminId && !(await managesGroup(user.id, managed[1]))) return res.status(403).json({ error: 'Only the people who run this group add files to it' });
  if (folder === 'business') {
    if (!ALLOWED_IMAGE_TYPES.includes(req.file.mimetype)) return res.status(400).json({ error: 'Upload a JPG, PNG, GIF or WebP picture' });
    const { data: unlock } = await supabaseAdmin.from('full_profile_unlocks').select('user_id').eq('user_id', user.id).maybeSingle();
    if (!unlock) return res.status(403).json({ error: 'Your full profile is still locked' });
  }
  const typeLimit = folder.startsWith('avatars/') ? 5 * 1024 * 1024 : ALLOWED_IMAGE_TYPES.includes(req.file.mimetype) ? MAX_IMAGE_SIZE : MAX_FILE_SIZE;
  if (req.file.size > typeLimit) return res.status(413).json({ error: 'File is larger than the allowed limit' });

  const key = `users/${user.id}/${folder}/${Date.now()}-${crypto.randomUUID()}-${cleanKeyPart(req.file.originalname)}`;
  try {
    await s3Client.send(new PutObjectCommand({
      Bucket: bucketName,
      Key: key,
      Body: req.file.buffer,
      ContentType: req.file.mimetype,
      ContentLength: req.file.size,
      CacheControl: PUBLIC_FOLDER.test(folder) ? 'public,max-age=31536000,immutable' : 'private,no-store',
    }));
    return res.status(201).json({
      key,
      publicUrl: PUBLIC_FOLDER.test(folder) ? publicFileUrl(req, key) : `private:${key}`,
    });
  } catch (error) {
    console.error('[Upload] Failed:', error);
    return res.status(500).json({ error: 'Failed to store file' });
  }
});

uploadRouter.get('/public/:encodedKey', async (req, res) => {
  try {
    const key = decodeKey(req.params.encodedKey);
    if (!(/^(users\/[a-f0-9-]{36}\/(images|avatars\/)|branding\/)/.test(key)) || key.includes('..')) return res.status(404).end();
    res.setHeader('Cache-Control', 'public,max-age=31536000,immutable');
    return await streamObject(key, res);
  } catch (error) {
    console.error('[Upload] Public read failed:', error);
    // A picture that is missing now must not stay missing for a year.
    res.setHeader('Cache-Control', 'no-store');
    return res.status(404).end();
  }
});

async function canReadPrivateKey(userId: string, key: string, token: string): Promise<boolean> {
  // Same gate for everyone, admins included: the photo is on an open profile, or it is your own.
  if (BUSINESS_PHOTO_KEY.test(key)) {
    const { data } = await supabaseAdmin.rpc('can_view_business_photo', { p_viewer: userId, p_key: key });
    return data === true;
  }
  const { data: profile } = await supabaseAdmin.from('profiles').select('role, membership_type').eq('id', userId).single();
  const isAdmin = profile?.role === 'admin' || profile?.role === 'superadmin';
  // Chats are closed to admins (P8), so their photos are too, unless one was reported.
  if (isAdmin && !CHAT_PHOTO_KEY.test(key)) return true;

  // Photos and files follow the post, chat or library entry they belong to. The
  // member's own rights decide, so blocks and hidden posts count here too (P8).
  const { data: asset } = await createUserScopedClient(token).from('assets').select('id').eq('storage_key', key).maybeSingle();
  if (asset) return true;

  const marker = `private:${key}`;
  if (isAdmin) {
    const { data: reported } = await supabaseAdmin.from('content_reports').select('id').contains('snapshot', { photos: [marker] }).limit(1).maybeSingle();
    return Boolean(reported);
  }
  const lesson = LESSON_VIDEO_KEY.exec(key);
  if (lesson) {
    const [, uploader, groupId] = lesson;
    if (uploader === userId) return true;
    const [{ data: recording }, { data: membership }, { data: group }] = await Promise.all([
      supabaseAdmin.from('recordings').select('id').eq('group_id', groupId).eq('video_url', marker).limit(1).maybeSingle(),
      supabaseAdmin.from('group_members').select('id').eq('group_id', groupId).eq('user_id', userId).maybeSingle(),
      supabaseAdmin.from('groups').select('is_premium, is_private').eq('id', groupId).maybeSingle(),
    ]);
    if (!recording || !group || (group.is_private && !membership)) return false;
    return process.env.FEATURE_PAYMENTS?.toLowerCase() !== 'true' || !group.is_premium
      || profile?.membership_type === 'premium' || profile?.role === 'moderator';
  }

  const { data: product } = await supabaseAdmin.from('activation_products').select('id').eq('file_url', marker).maybeSingle();
  if (product) {
    const { data: completed } = await supabaseAdmin.from('activation_requests').select('id').eq('product_id', product.id).eq('user_id', userId).eq('status', 'completed').maybeSingle();
    if (completed) return true;
  }
  return false;
}

uploadRouter.get('/content/:encodedKey', async (req, res) => {
  const user = await authenticateUser(req);
  if (!user) return res.status(401).json({ error: 'Authentication required' });
  try {
    const key = decodeKey(req.params.encodedKey);
    if (!key.startsWith('users/') || key.includes('..') || !(await canReadPrivateKey(user.id, key, bearer(req)))) return res.status(403).json({ error: 'File access denied' });
    res.setHeader('Cache-Control', 'private,no-store');
    return await streamObject(key, res);
  } catch (error) {
    console.error('[Upload] Private read failed:', error);
    return res.status(404).json({ error: 'File not found' });
  }
});

// Lesson videos: a <video> element cannot send the login token, so an authorized
// member swaps it for a signed link that lasts three hours and works for that
// one video. The stream supports Range requests, which seeking needs.
const STREAM_TTL_MS = 3 * 60 * 60 * 1000;
const streamSecret = crypto.createHmac('sha256', process.env.SUPABASE_SECRET_KEY || '').update('powerbase:lesson-video').digest();
const signStream = (encodedKey: string, expires: string) =>
  crypto.createHmac('sha256', streamSecret).update(`${encodedKey}.${expires}`).digest('base64url');

uploadRouter.get('/ticket/:encodedKey', async (req, res) => {
  const user = await authenticateUser(req);
  if (!user) return res.status(401).json({ error: 'Authentication required' });
  const key = decodeKey(req.params.encodedKey);
  if (!LESSON_VIDEO_KEY.test(key) || !(await canReadPrivateKey(user.id, key, bearer(req)))) return res.status(403).json({ error: 'Video access denied' });
  const encodedKey = encodeKey(key);
  const expires = String(Date.now() + STREAM_TTL_MS);
  const origin = process.env.PUBLIC_API_URL?.replace(/\/+$/, '') || `${req.protocol}://${req.get('host')}`;
  res.setHeader('Cache-Control', 'private,no-store');
  return res.json({ url: `${origin}/api/upload/stream/${encodedKey}?e=${expires}&s=${signStream(encodedKey, expires)}` });
});

uploadRouter.get('/stream/:encodedKey', async (req, res) => {
  const { encodedKey } = req.params;
  const expires = String(req.query.e ?? '');
  const given = Buffer.from(String(req.query.s ?? ''));
  const expected = Buffer.from(signStream(encodedKey, expires));
  if (given.length !== expected.length || !crypto.timingSafeEqual(given, expected) || !(Number(expires) > Date.now())) {
    return res.status(403).json({ error: 'This video link has expired' });
  }
  const range = /^bytes=\d*-\d*$/.test(req.headers.range ?? '') ? req.headers.range : undefined;
  try {
    const object = await s3Client.send(new GetObjectCommand({ Bucket: bucketName, Key: decodeKey(encodedKey), Range: range }));
    res.status(object.ContentRange ? 206 : 200);
    if (object.ContentRange) res.setHeader('Content-Range', object.ContentRange);
    if (object.ContentLength !== undefined) res.setHeader('Content-Length', object.ContentLength.toString());
    res.type(object.ContentType || 'video/mp4');
    res.setHeader('Accept-Ranges', 'bytes');
    res.setHeader('Cache-Control', 'private,no-store');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    const body = object.Body as (NodeJS.ReadableStream & { destroy?: () => void }) | undefined;
    if (!body) return res.end();
    body.on('error', () => res.destroy());
    res.on('close', () => body.destroy?.());
    body.pipe(res);
    return;
  } catch (error) {
    if ((error as { $metadata?: { httpStatusCode?: number } }).$metadata?.httpStatusCode === 416) return res.status(416).end();
    console.error('[Upload] Video stream failed:', error);
    return res.status(404).end();
  }
});

uploadRouter.post('/delete', async (req, res) => {
  const user = await authenticateUser(req);
  if (!user) return res.status(401).json({ error: 'Authentication required' });
  const parsed = z.object({ key: z.string().min(1).max(500) }).safeParse(req.body);
  if (!parsed.success || parsed.data.key.includes('..')) return res.status(400).json({ error: 'Invalid file key' });
  const { data: profile } = await supabaseAdmin.from('profiles').select('role').eq('id', user.id).single();
  const isAdmin = profile?.role === 'admin' || profile?.role === 'superadmin';
  if (!isAdmin && !parsed.data.key.startsWith(`users/${user.id}/`)) return res.status(403).json({ error: 'You can only delete your own files' });
  try {
    await s3Client.send(new DeleteObjectCommand({ Bucket: bucketName, Key: parsed.data.key }));
    return res.json({ success: true });
  } catch (error) {
    console.error('[Upload] Delete failed:', error);
    return res.status(500).json({ error: 'Failed to delete file' });
  }
});

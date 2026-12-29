import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import { rateLimit } from 'express-rate-limit';
import { healthRouter } from './routes/health.js';
import passwordResetRouter from './routes/password-reset.js';
import emailPreviewRouter from './routes/email-preview.js';
import { accountRouter } from './routes/account.js';
import { notificationsRouter } from './routes/notifications.js';
import { backupRouter } from './routes/backup.js';
import { uploadRouter } from './routes/upload.js';
import { joinRouter } from './routes/join.js';
import { invitesRouter } from './routes/invites.js';
import { qrRouter } from './routes/qr.js';
import { requestsRouter } from './routes/requests.js';
import { moderationRouter } from './routes/moderation.js';
import { siteSettingsRouter } from './routes/site-settings.js';
// Roost routers hidden for v1 (docs/DEV_PLAN.md §2): kept, mounted only when
// their FEATURE_* variable is "true".
import { stripeWebhookRouter } from './routes/stripe-webhook.js';
import { stripeApiRouter } from './routes/stripe-api.js';
import { activationApiRouter } from './routes/activation-api.js';
import { liveRoomRouter } from './routes/live-room.js';

const serverFeature = (name: string) => process.env[name]?.toLowerCase() === 'true';
const SERVER_FEATURES = {
  payments: serverFeature('FEATURE_PAYMENTS'),
  activations: serverFeature('FEATURE_ACTIVATIONS'),
  liveRoom: serverFeature('FEATURE_LIVE_ROOM'),
};
import { initRedis, closeRedis, isRedisAvailable, isRedisConfigured } from './lib/redis.js';
import {
  apiRateLimiter,
  imageRateLimiter,
  webhookRateLimiter,
  createAdminRateLimiter,
  authRateLimiter,
} from './middleware/redis-rate-limit.js';
import { enforceAccountStatus } from './middleware/auth-assurance.js';
import { supabaseAdmin } from './lib/supabase.js';
import { startDemoMaintenance } from './services/demo-maintenance.js';
import { startPush } from './services/push.js';
import { startFileDeletions } from './services/file-deletions.js';
import { startNotificationEmails } from './services/notification-emails.js';
import { alertMailer } from './routes/notifications.js';
import { bucketName, s3Client } from './lib/storage.js';

const app = express();
const PORT = process.env.PORT || 3000;

// Conditional trust proxy - only enable in production or when explicitly configured
// This prevents IP spoofing in development environments
const shouldTrustProxy = process.env.NODE_ENV === 'production' || process.env.TRUST_PROXY === 'true';
// How many proxies stand before this server (default one). The limits count per
// address, and X-Forwarded-For is only believed for this many hops.
const PROXY_HOPS = Math.max(1, Number.parseInt(process.env.TRUST_PROXY_HOPS ?? '', 10) || 1);
if (shouldTrustProxy) {
  app.set('trust proxy', PROXY_HOPS);
}
console.log(`Trust proxy: ${shouldTrustProxy ? 'enabled' : 'disabled'}`);

// CORS configuration - must be before other middleware
const configuredOrigins = process.env.ALLOWED_ORIGINS?.split(',').map((origin) => origin.trim()).filter(Boolean) || [];
if (process.env.NODE_ENV === 'production' && configuredOrigins.length === 0) {
  throw new Error('ALLOWED_ORIGINS is required in production');
}
const allowedOrigins = configuredOrigins.length > 0 ? configuredOrigins : ['http://localhost:5000'];
app.use(cors({
  origin: allowedOrigins,
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization'],
}));

// Security middleware (after CORS to not block preflight)
app.use(helmet({
  crossOriginResourcePolicy: { policy: 'cross-origin' },
}));

// Rate limiting - use Redis-backed rate limiters for distributed state persistence
// Falls back to in-memory if Redis is unavailable
// Seeking in a lesson video sends many small Range requests. They carry a
// signature (routes/upload.ts), so they skip the general limit.
const isVideoStream = (req: express.Request) => req.path.startsWith('/upload/stream/');
// A photo feed loads many small images, and phones on one mobile network can
// share an address, so image reads have their own, higher limit.
const isImageRead = (req: express.Request) => (req.method === 'GET' || req.method === 'HEAD')
  && (req.path.startsWith('/upload/public/') || req.path.startsWith('/upload/content/'));
const USE_REDIS_RATE_LIMIT = isRedisConfigured() && process.env.REDIS_RATE_LIMIT !== 'false';

if (USE_REDIS_RATE_LIMIT) {
  console.log('[RateLimit] Using Redis-backed rate limiting with in-memory fallback');
  app.use('/api/', (req, res, next) => {
    if (isVideoStream(req)) return next();
    return (isImageRead(req) ? imageRateLimiter : apiRateLimiter)(req, res, next);
  });
  app.use('/api/webhooks/', webhookRateLimiter);
} else {
  // Fallback to express-rate-limit (in-memory)
  console.log('[RateLimit] Using in-memory rate limiting');
  const limiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 300,
    skip: (req) => isVideoStream(req) || isImageRead(req),
    message: { error: 'Too many requests from this IP, please try again later.' },
  });
  const imageLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 3000,
    skip: (req) => !isImageRead(req),
    message: { error: 'Too many requests from this IP, please try again later.' },
  });
  app.use('/api/', limiter, imageLimiter);

  const webhookLimiter = rateLimit({
    windowMs: 1 * 60 * 1000,
    max: 50,
    message: { error: 'Too many webhook requests.' },
  });
  app.use('/api/webhooks/', webhookLimiter);
}

// Extract user ID from JWT token for user-based rate limiting (used by express-rate-limit fallback)
function extractUserIdFromToken(req: express.Request): string {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return req.ip || 'unknown';
  }

  try {
    const token = authHeader.substring(7);
    const parts = token.split('.');
    if (parts.length !== 3) {
      return req.ip || 'unknown';
    }
    const payload = JSON.parse(Buffer.from(parts[1], 'base64').toString('utf-8'));
    return payload.sub || req.ip || 'unknown';
  } catch {
    return req.ip || 'unknown';
  }
}

// Admin rate limiter - Redis-backed or express-rate-limit fallback
const adminLimiter = USE_REDIS_RATE_LIMIT
  ? createAdminRateLimiter()
  : rateLimit({
      windowMs: 1 * 60 * 1000,
      max: 30,
      message: { error: 'Too many admin requests, please try again later.' },
      keyGenerator: extractUserIdFromToken,
    });

// Stripe webhook needs the raw body for signature verification: mount BEFORE the JSON parser
if (SERVER_FEATURES.payments) {
  app.use('/api/webhooks/stripe', express.raw({ type: 'application/json' }), stripeWebhookRouter);
}

// Body parsing
app.use(express.urlencoded({ extended: true, limit: '1mb' }));
app.use(express.json({ limit: '1mb' }));
app.use('/api', enforceAccountStatus);

// Auth rate limiting (stricter for password reset to prevent abuse)
// Use Redis-backed rate limiter for distributed state
const authLimiterMiddleware = USE_REDIS_RATE_LIMIT
  ? authRateLimiter
  : rateLimit({
      windowMs: 15 * 60 * 1000,
      max: 10,
      message: { error: 'Too many password reset attempts, please try again later.' },
    });

// Routes
app.use('/api/health', healthRouter);
// First, so the strict limit against password guessing does not stop a signed-in
// member who opened Settings a few times from deleting their account.
app.use('/api/auth', accountRouter);
app.use('/api/auth', authLimiterMiddleware, passwordResetRouter);
app.use('/api/notifications', notificationsRouter);
app.use('/api/email-preview', emailPreviewRouter); // Dev only - disabled in production
app.use('/api/backup', backupRouter);
app.use('/api/upload', uploadRouter);
app.use('/api/site-settings', siteSettingsRouter);

// PowerBase routers (registered in Phase 0; owners fill them in their phase)
// Admin decisions on applications (P3); applicants never call this API.
app.use('/api/join', adminLimiter, joinRouter);
app.use('/api/invites', adminLimiter, invitesRouter);
app.use('/api/qr', adminLimiter, qrRouter);
app.use('/api/requests', requestsRouter);
app.use('/api/moderation', moderationRouter);

// Roost routers hidden for v1
if (SERVER_FEATURES.payments) app.use('/api/stripe', adminLimiter, stripeApiRouter);
if (SERVER_FEATURES.activations) app.use('/api/activations', adminLimiter, activationApiRouter);
if (SERVER_FEATURES.liveRoom) app.use('/api/live-room', liveRoomRouter);

// Error handling middleware
app.use((err: Error & { type?: string; status?: number }, req: express.Request, res: express.Response, _next: express.NextFunction) => {
  if (err.type === 'entity.parse.failed' || err.status === 400) {
    return res.status(400).json({ error: 'Malformed request body' });
  }
  // Too large, or not the form that was expected (multer)
  if (err.type === 'entity.too.large' || (err as { code?: string }).code === 'LIMIT_FILE_SIZE') {
    return res.status(413).json({ error: 'File is larger than the allowed limit' });
  }
  if (err.name === 'MulterError') return res.status(400).json({ error: 'Malformed request body' });
  console.error('Server error:', err);
  return res.status(500).json({
    error: 'Internal server error',
    message: process.env.NODE_ENV === 'development' ? err.message : undefined,
  });
});

// 404 handler
app.use((_req, res) => {
  res.status(404).json({ error: 'Not found' });
});

// Initialize Redis and start server
async function startServer() {
  // Initialize Redis connection
  await initRedis();
  console.log(`[Cache] Redis available: ${isRedisAvailable()}`);
  const stopDemoMaintenance = startDemoMaintenance(supabaseAdmin, process.env);
  const stopPush = startPush(supabaseAdmin, process.env);
  const stopEmails = startNotificationEmails(supabaseAdmin, alertMailer, process.env);
  const stopFiles = startFileDeletions(supabaseAdmin, s3Client, bucketName);

  // HOST=127.0.0.1 behind nginx on the same machine, so nobody can go around the
  // proxy and make up an X-Forwarded-For. Unset (Docker, local): every address.
  const server = app.listen({ port: Number(PORT), host: process.env.HOST || undefined }, () => {
    console.log(`Server running on port ${PORT}`);
    console.log(`Environment: ${process.env.NODE_ENV || 'development'}`);
    console.log(`Allowed origins: ${allowedOrigins.join(', ')}`);
  });

  // Graceful shutdown handler
  async function gracefulShutdown(signal: string) {
    console.log(`${signal} received, shutting down gracefully...`);
    stopDemoMaintenance();
    stopPush();
    stopEmails();
    stopFiles();
    server.close(async () => {
      console.log('HTTP server closed');
      await closeRedis();
      process.exit(0);
    });
    // Force exit if server hasn't closed in 8 seconds
    setTimeout(() => {
      console.error('Forced shutdown after timeout');
      process.exit(1);
    }, 8000);
  }

  process.on('SIGTERM', () => gracefulShutdown('SIGTERM'));
  process.on('SIGINT', () => gracefulShutdown('SIGINT'));
}

startServer().catch(console.error);

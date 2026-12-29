import { S3Client } from '@aws-sdk/client-s3';
import { createDiskStorage, type ObjectStore } from './disk-storage.js';

// Files on this machine instead of S3 (deploy/native). Uploads stop when less than
// STORAGE_MIN_FREE_GB is left on the disk.
const storageDir = process.env.STORAGE_DIR?.trim() || '';
const minFree = Number(process.env.STORAGE_MIN_FREE_GB || 20) * 1024 ** 3;
if (!Number.isFinite(minFree)) throw new Error('STORAGE_MIN_FREE_GB must be a number');

const region = process.env.AWS_REGION || 'us-east-1';
export const bucketName = process.env.AWS_S3_BUCKET || (storageDir ? 'uploads' : '');
const s3Endpoint = process.env.S3_ENDPOINT?.trim().replace(/\/+$/, '') || undefined;
const accessKeyId = process.env.AWS_ACCESS_KEY_ID;
const secretAccessKey = process.env.AWS_SECRET_ACCESS_KEY;
if (!bucketName) throw new Error('AWS_S3_BUCKET is required');
if (Boolean(accessKeyId) !== Boolean(secretAccessKey)) throw new Error('Both AWS access-key variables must be configured together');
if (s3Endpoint && (!accessKeyId || !secretAccessKey)) throw new Error('S3-compatible storage requires explicit access credentials');

export const s3Client: ObjectStore = storageDir ? createDiskStorage(storageDir, minFree) : new S3Client({
  region,
  ...(accessKeyId && secretAccessKey ? { credentials: { accessKeyId, secretAccessKey } } : {}),
  ...(s3Endpoint ? { endpoint: s3Endpoint, forcePathStyle: true } : {}),
});

import {
  DeleteObjectCommand, DeleteObjectsCommand, GetObjectCommand, ListObjectsV2Command, PutObjectCommand, type S3Client,
} from '@aws-sdk/client-s3';
import crypto from 'crypto';
import { promises as fs } from 'fs';
import path from 'path';

/**
 * Files on this machine's own disk, behind the few S3 commands the API uses, so
 * the routes do not know the difference. Set STORAGE_DIR to turn it on.
 *
 *   <root>/<bucket>/<key>         the file
 *   <root>/<bucket>.types/<key>   its content type
 *
 * Nothing serves this folder directly: every read goes through routes/upload.ts,
 * which checks who is asking.
 */
export type ObjectStore = Pick<S3Client, 'send'>;

const failure = (name: string, httpStatusCode: number) => Object.assign(new Error(name), { name, $metadata: { httpStatusCode } });
const missing = (error: unknown) => ['ENOENT', 'ENOTDIR', 'EISDIR', 'EPERM'].includes((error as NodeJS.ErrnoException).code ?? '');

/** A key becomes a path only when every part of it is a plain name. */
function partsOf(key: string | undefined): string[] {
  const parts = (key ?? '').split('/');
  if (parts.some(part => !part || part === '.' || part === '..' || /[\\\0]/.test(part))) throw failure('InvalidKey', 400);
  return parts;
}

/** The first and last byte to send, null for the whole file. */
export function readRange(header: string | undefined, size: number): { start: number; end: number } | null {
  const match = /^bytes=(\d*)-(\d*)$/.exec(header ?? '');
  if (!match || (!match[1] && !match[2])) return null;
  const start = match[1] ? Number(match[1]) : Math.max(0, size - Number(match[2]));
  const end = match[1] && match[2] ? Math.min(Number(match[2]), size - 1) : size - 1;
  if (start >= size || start > end) throw failure('InvalidRange', 416);
  return { start, end };
}

export function createDiskStorage(root: string, minFreeBytes: number): ObjectStore {
  if (!path.isAbsolute(root)) throw new Error('STORAGE_DIR must be a full path');
  const fileOf = (bucket: string | undefined, key: string | undefined) => path.join(root, ...partsOf(bucket), ...partsOf(key));
  const typeOf = (bucket: string | undefined, key: string | undefined) => fileOf(`${bucket}.types`, key);

  // Written next to its place and then renamed, so a half-written file is never read.
  async function write(target: string, body: Buffer | string) {
    await fs.mkdir(path.dirname(target), { recursive: true, mode: 0o750 });
    const waiting = path.join(path.dirname(target), `.${crypto.randomUUID()}.part`);
    try {
      await fs.writeFile(waiting, body, { mode: 0o640, flush: true });
      await fs.rename(waiting, target);
    } catch (error) {
      await fs.unlink(waiting).catch(() => undefined);
      throw error;
    }
  }
  // Like S3: deleting what is not there is fine.
  async function remove(bucket: string | undefined, key: string | undefined) {
    for (const target of [fileOf(bucket, key), typeOf(bucket, key)]) {
      await fs.unlink(target).catch(error => { if (!missing(error)) throw error; });
    }
  }

  async function send(command: unknown): Promise<unknown> {
    if (command instanceof PutObjectCommand) {
      const { Bucket, Key, Body, ContentType } = command.input;
      if (!Buffer.isBuffer(Body)) throw new Error('Disk storage takes a Buffer');
      const file = fileOf(Bucket, Key);
      await fs.mkdir(root, { recursive: true, mode: 0o750 });
      const disk = await fs.statfs(root);
      // Other sites may share this disk. A full one would stop them too.
      if (disk.bavail * disk.bsize - Body.length < minFreeBytes) throw failure('DiskAlmostFull', 507);
      await write(typeOf(Bucket, Key), ContentType ?? 'application/octet-stream');
      await write(file, Body);
      return {};
    }
    if (command instanceof GetObjectCommand) {
      const { Bucket, Key, Range } = command.input;
      const handle = await fs.open(fileOf(Bucket, Key), 'r').catch(error => { throw missing(error) ? failure('NoSuchKey', 404) : error; });
      try {
        const info = await handle.stat();
        if (!info.isFile()) throw failure('NoSuchKey', 404);
        const range = readRange(Range, info.size);
        const ContentType = await fs.readFile(typeOf(Bucket, Key), 'utf8').catch(() => 'application/octet-stream');
        return {
          Body: handle.createReadStream(range ?? {}),
          ContentType,
          ContentLength: range ? range.end - range.start + 1 : info.size,
          ContentRange: range ? `bytes ${range.start}-${range.end}/${info.size}` : undefined,
          LastModified: info.mtime,
        };
      } catch (error) {
        await handle.close();
        throw error;
      }
    }
    if (command instanceof DeleteObjectCommand) {
      await remove(command.input.Bucket, command.input.Key);
      return {};
    }
    if (command instanceof DeleteObjectsCommand) {
      const Errors: { Key?: string; Message: string }[] = [];
      for (const { Key } of command.input.Delete?.Objects ?? []) {
        await remove(command.input.Bucket, Key).catch(error => Errors.push({ Key, Message: (error as Error).message }));
      }
      return { Errors };
    }
    if (command instanceof ListObjectsV2Command) {
      const { Bucket, Prefix = '' } = command.input;
      const folder = Prefix.slice(0, Prefix.lastIndexOf('/') + 1);
      const Contents: { Key: string; Size: number; LastModified: Date }[] = [];
      const walk = async (at: string): Promise<void> => {
        const place = path.join(root, ...partsOf(Bucket), ...(at ? partsOf(at.slice(0, -1)) : []));
        const entries = await fs.readdir(place, { withFileTypes: true }).catch(error => { if (missing(error)) return []; throw error; });
        for (const entry of entries) {
          const Key = at + entry.name;
          if (entry.isDirectory()) await walk(`${Key}/`);
          else if (entry.isFile() && Key.startsWith(Prefix) && !entry.name.endsWith('.part')) {
            const info = await fs.stat(path.join(place, entry.name));
            Contents.push({ Key, Size: info.size, LastModified: info.mtime });
          }
        }
      };
      await walk(folder);
      return { Contents, IsTruncated: false };
    }
    throw new Error('Disk storage does not know this command');
  }
  return { send } as unknown as ObjectStore;
}

import { DeleteObjectsCommand, ListObjectsV2Command, type S3Client } from '@aws-sdk/client-s3';
import type { SupabaseClient } from '@supabase/supabase-js';

/**
 * Deletes the stored files of deleted accounts. The database leaves one row per
 * account in file_deletions (delete_member_account); the row goes when its files
 * are gone, so a storage outage only delays this.
 */
const EVERY = 10 * 60_000;
interface Row { id: number; prefix: string; keep: string[]; also: string[]; attempts: number }
const OWN_FOLDER = /^users\/[0-9a-f-]{36}\/$/;

export async function deleteWaitingFiles(db: SupabaseClient, s3: Pick<S3Client, 'send'>, bucket: string): Promise<number> {
  const { data, error } = await db.from('file_deletions').select('id, prefix, keep, also, attempts').lte('next_try_at', new Date().toISOString()).order('id').limit(20);
  if (error) throw new Error(error.message);
  let removed = 0;
  for (const row of (data ?? []) as Row[]) {
    try {
      // The database checks this too. A wrong prefix here would empty the bucket.
      if (!OWN_FOLDER.test(row.prefix)) throw new Error(`Unexpected folder ${row.prefix}`);
      const keep = new Set(row.keep);
      const keys = row.also.filter(key => key.startsWith('users/'));
      let next: string | undefined;
      do {
        const page = await s3.send(new ListObjectsV2Command({ Bucket: bucket, Prefix: row.prefix, ContinuationToken: next }));
        for (const item of page.Contents ?? []) if (item.Key && !keep.has(item.Key)) keys.push(item.Key);
        next = page.IsTruncated ? page.NextContinuationToken : undefined;
      } while (next);
      for (let i = 0; i < keys.length; i += 1000) {
        const answer = await s3.send(new DeleteObjectsCommand({ Bucket: bucket, Delete: { Objects: keys.slice(i, i + 1000).map(Key => ({ Key })), Quiet: true } }));
        if (answer.Errors?.length) throw new Error(`${answer.Errors.length} files were not deleted`);
      }
      const { error: doneError } = await db.from('file_deletions').delete().eq('id', row.id);
      if (doneError) throw new Error(doneError.message);
      removed += keys.length;
    } catch (failure) {
      console.error('[Files] Will try again:', failure instanceof Error ? failure.message : 'failed');
      await db.from('file_deletions').update({ attempts: row.attempts + 1, next_try_at: new Date(Date.now() + Math.min(24 * 60, 2 ** row.attempts * 5) * 60_000).toISOString() }).eq('id', row.id);
    }
  }
  return removed;
}

export function startFileDeletions(db: SupabaseClient, s3: Pick<S3Client, 'send'>, bucket: string): () => void {
  const run = () => void deleteWaitingFiles(db, s3, bucket).catch(error => console.error('[Files]', error instanceof Error ? error.message : 'failed'));
  const timer = setInterval(run, EVERY);
  timer.unref();
  run();
  return () => clearInterval(timer);
}

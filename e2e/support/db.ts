import { execFile } from 'node:child_process';
import { STACK } from './stack';

/** A value inside SQL text. */
export const q = (value: string | number | boolean | null | undefined): string =>
    value === null || value === undefined ? 'NULL' : typeof value === 'string' ? `'${value.replace(/'/g, "''")}'` : String(value);

/** Runs SQL as the owner of the test database: for arranging a situation, never for what the test is about. */
export function sql(text: string): Promise<string> {
    return new Promise((resolve, reject) => {
        const child = execFile('docker', ['exec', '-i', STACK.database, 'psql', '-v', 'ON_ERROR_STOP=1', '-U', 'postgres', '-d', 'postgres', '-qAt'],
            { maxBuffer: 8 * 1024 * 1024 }, (error, out, err) => error ? reject(new Error(`${err.trim() || error.message}\n${text}`)) : resolve(out.trim()));
        child.stdin!.end(text);
    });
}

/** The rows of one SELECT. */
export async function rows<T = Record<string, any>>(select: string): Promise<T[]> {
    return JSON.parse(await sql(`SELECT coalesce(json_agg(t), '[]') FROM (${select}) t`)) as T[];
}

/** The scheduled jobs work on the whole database, so two tests must not run them at the same moment. */
export const job = (call: string) => sql(`BEGIN; SELECT pg_advisory_xact_lock(20261223); SELECT ${call}; COMMIT;`);

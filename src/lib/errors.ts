/**
 * A sentence for the member. Rules in the database raise P0001 with words meant
 * to be read ("Please leave out ..."); every other error gets the fallback.
 */
export function errorText(error: unknown, fallback: string): string {
    const { code, message } = (error ?? {}) as { code?: string; message?: string };
    return code === 'P0001' && message ? message : fallback;
}

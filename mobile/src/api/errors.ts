/** Our own database messages (P0001) are written for members; anything else is not. */
export function sayError(error: unknown, fallback: string): string {
    const { code, message } = (error ?? {}) as { code?: string; message?: string };
    return code === 'P0001' && message ? message.replace(/[.\s]*$/, '.') : fallback;
}

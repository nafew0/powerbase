const ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';

/** URL-safe base64 of UTF-8 text: how the server names private files. */
export function base64Url(text: string): string {
    const bytes = Array.from(unescape(encodeURIComponent(text)), c => c.charCodeAt(0));
    let out = '';
    for (let i = 0; i < bytes.length; i += 3) {
        const n = (bytes[i] << 16) | ((bytes[i + 1] ?? 0) << 8) | (bytes[i + 2] ?? 0);
        const parts = [n >> 18, (n >> 12) & 63, (n >> 6) & 63, n & 63].slice(0, Math.min(4, bytes.length - i + 1));
        out += parts.map(p => ALPHABET[p]).join('');
    }
    return out;
}

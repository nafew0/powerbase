// The phone's secure storage may refuse values over about 2 KB, and a session
// is larger. This splits a value over several keys. Plain code, so it is
// tested without a phone (test/session.check.ts).

export interface KeyStore {
    get(key: string): Promise<string | null>;
    set(key: string, value: string): Promise<void>;
    remove(key: string): Promise<void>;
}

const SIZE = 1800;

export function chunkedStore(store: KeyStore) {
    const count = async (key: string) => Number(await store.get(`${key}.n`)) || 0;
    return {
        async getItem(key: string): Promise<string | null> {
            const n = await count(key);
            if (!n) return null;
            const parts = await Promise.all(Array.from({ length: n }, (_, i) => store.get(`${key}.${i}`)));
            // A missing part means a write was interrupted: sign in again.
            return parts.some(part => part === null) ? null : parts.join('');
        },
        async setItem(key: string, value: string): Promise<void> {
            const before = await count(key);
            // encodeURIComponent keeps every part plain ASCII, so 1 character is 1 byte.
            const text = encodeURIComponent(value);
            const parts = text.match(new RegExp(`.{1,${SIZE}}`, 'g')) ?? [''];
            await store.remove(`${key}.n`);
            await Promise.all(parts.map((part, i) => store.set(`${key}.${i}`, part)));
            await store.set(`${key}.n`, String(parts.length));
            for (let i = parts.length; i < before; i++) await store.remove(`${key}.${i}`);
        },
        async removeItem(key: string): Promise<void> {
            const n = await count(key);
            await store.remove(`${key}.n`);
            for (let i = 0; i < n; i++) await store.remove(`${key}.${i}`);
        },
    };
}

/** Undoes the encoding above when reading. */
export function decoded<T extends { getItem(key: string): Promise<string | null> }>(store: T): T {
    return {
        ...store,
        getItem: async (key: string) => {
            const text = await store.getItem(key);
            if (text === null) return null;
            try { return decodeURIComponent(text); } catch { return null; }
        },
    };
}

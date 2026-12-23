import { useEffect, useState } from 'react';
import { getSignedDownloadUrl } from '@/services/s3';
import { supabase } from '@/services/supabase';

// Photos in the feed and in chat stay in memory for a while: scrolling back or
// opening a chat again shows them at once. The oldest go first, all on sign-out.
const KEEP = 80;
const kept = new Map<string, Promise<string>>();
let watching = false;
function keptUrl(source: string): Promise<string> {
    if (!watching) {
        watching = true;
        supabase.auth.onAuthStateChange(event => { if (event === 'SIGNED_OUT') [...kept.keys()].forEach(drop); });
    }
    const found = kept.get(source) ?? getSignedDownloadUrl(source);
    kept.delete(source);
    kept.set(source, found);
    found.catch(() => kept.delete(source));
    if (kept.size > KEEP) drop(kept.keys().next().value!);
    return found;
}
/** A photo that was just sent from this device needs no download. */
export function keepUrl(source: string, url: string) {
    if (source.startsWith('private:') && !kept.has(source)) kept.set(source, Promise.resolve(url));
}
function drop(source: string) {
    void kept.get(source)?.then(url => URL.revokeObjectURL(url), () => undefined);
    kept.delete(source);
}

/** The address of a private file. `keep` is for photos that come back often. `ready` waits, for a photo far off screen. */
export function useAssetUrl(source?: string | null, { keep = false, ready = true } = {}) {
    const [url, setUrl] = useState(source?.startsWith('private:') ? '' : source || '');
    const [error, setError] = useState<string | null>(null);

    useEffect(() => {
        let active = true;
        let blobUrl = '';
        setError(null);
        if (!source) {
            setUrl('');
            return () => { active = false; };
        }
        if (!source.startsWith('private:')) {
            setUrl(source);
            return () => { active = false; };
        }
        setUrl('');
        if (!ready) return () => { active = false; };
        (keep ? keptUrl(source) : getSignedDownloadUrl(source)).then((resolved) => {
            if (!active) {
                if (!keep) URL.revokeObjectURL(resolved);
                return;
            }
            if (!keep) blobUrl = resolved;
            setUrl(resolved);
        }).catch((reason) => {
            if (active) setError(reason instanceof Error ? reason.message : 'File access denied');
        });
        return () => {
            active = false;
            if (blobUrl) URL.revokeObjectURL(blobUrl);
        };
    }, [source, keep, ready]);

    return { url, error, isLoading: Boolean(source?.startsWith('private:') && !url && !error) };
}

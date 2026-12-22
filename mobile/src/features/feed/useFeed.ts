import { useCallback, useEffect, useMemo, useState } from 'react';
import { AppState } from 'react-native';
import { useInfiniteQuery } from '@tanstack/react-query';
import { supabase } from '@/api/client';
import { feedPage, PAGE, saved, type Post } from '@/api/feed';
import { queryClient } from '@/api/query';
import { useSession } from '@/session/SessionProvider';
import type { FeedData } from './cache';

export interface FeedOptions { group?: string | null; author?: string }

/** One feed: everything, a league, or one member's posts. */
export function useFeed({ group = null, author }: FeedOptions) {
    const { userId } = useSession();
    const key = useMemo(() => ['feed', group ?? 'all', author ?? 'all'], [group, author]);
    const home = !group && !author;
    const [fresh, setFresh] = useState(0);

    const query = useInfiniteQuery({
        queryKey: key,
        queryFn: async ({ pageParam }) => {
            const page = await feedPage({ group, author, before: pageParam });
            if (home && !pageParam) void saved.write('feed', page);
            return page;
        },
        initialPageParam: undefined as Pick<Post, 'id' | 'created_at'> | undefined,
        getNextPageParam: last => {
            const rows = author ? last : last.filter(post => !post.is_pinned);
            return rows.length >= PAGE ? { id: rows[rows.length - 1].id, created_at: rows[rows.length - 1].created_at } : undefined;
        },
        refetchOnWindowFocus: false, // the list must not jump; "new posts" offers it instead
    });

    // Show the last feed at once while the new one loads, or when offline.
    useEffect(() => {
        if (!home) return;
        void saved.read<Post[]>('feed').then(page => {
            if (page?.length && !queryClient.getQueryData(key)) queryClient.setQueryData<FeedData>(key, { pages: [page], pageParams: [undefined] }, { updatedAt: 1 });
        });
    }, [home, key]);

    const posts = useMemo(() => {
        const seen = new Set<string>();
        return (query.data?.pages.flat() ?? []).filter(post => !seen.has(post.id) && seen.add(post.id));
    }, [query.data]);

    const count = useCallback(async () => {
        if (author) return;
        const known = (queryClient.getQueryData<FeedData>(key)?.pages.flat() ?? []).filter(post => !post.is_pinned);
        const newest = known[0]?.created_at;
        if (!newest) return;
        const latest = await feedPage({ group, limit: 20 }).catch(() => []);
        const ids = new Set(known.map(post => post.id));
        setFresh(latest.filter(post => !post.is_pinned && !ids.has(post.id) && post.created_at > newest && post.author.id !== userId).length);
    }, [author, group, key, userId]);

    // New posts arrive live while the app is open; returning to it asks once.
    useEffect(() => {
        if (author) return;
        const channel = supabase.channel(`mobile-feed-${group ?? 'all'}`)
            .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'posts', ...(group && { filter: `group_id=eq.${group}` }) }, () => void count())
            .subscribe();
        const listener = AppState.addEventListener('change', state => { if (state === 'active') void count(); });
        return () => { listener.remove(); void supabase.removeChannel(channel); };
    }, [author, count, group]);

    const { refetch } = query;
    const refresh = useCallback(async () => {
        // Start again from the first page instead of reloading every page read so far.
        queryClient.setQueryData<FeedData>(key, data => data && { pages: data.pages.slice(0, 1), pageParams: data.pageParams.slice(0, 1) });
        await refetch();
        setFresh(0);
    }, [key, refetch]);

    return { ...query, posts, fresh, refresh };
}

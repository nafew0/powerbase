import { useCallback, useEffect, useMemo, useState } from 'react';
import { AppState } from 'react-native';
import { useInfiniteQuery } from '@tanstack/react-query';
import { CHAT_PAGE, chatPage, markChatRead, PHOTO_ONLY, sendMessage, type Message } from '@/api/chat';
import { sayError } from '@/api/errors';
import { queryClient } from '@/api/query';
import { uploadPhoto } from '@/api/upload';
import { setOpenChat } from '@/features/inbox/InboxProvider';
import type { Outgoing } from './Bubble';

let next = 0;

/** One chat: its messages, the ones still being sent, and marking it read. */
export function useChat(me: string, other: string) {
    const key = useMemo(() => ['chat', other], [other]);
    const query = useInfiniteQuery({
        queryKey: key,
        queryFn: ({ pageParam }) => chatPage(me, other, pageParam),
        initialPageParam: undefined as string | undefined,
        getNextPageParam: last => (last.length >= CHAT_PAGE ? last[last.length - 1].created_at : undefined),
        staleTime: 0,
    });
    const messages = useMemo(() => {
        const seen = new Set<string>();
        return (query.data?.pages.flat() ?? []).filter(message => !seen.has(message.id) && seen.add(message.id));
    }, [query.data]);

    const [outbox, setOutbox] = useState<Outgoing[]>([]);
    const patch = useCallback((id: string, change: Partial<Outgoing>) => setOutbox(old => old.map(item => (item.id === id ? { ...item, ...change } : item))), []);

    const deliver = useCallback(async (item: Outgoing) => {
        try {
            const keys: string[] = [];
            for (const [i, uri] of item.photos.entries()) {
                const label = item.photos.length > 1 ? `Photo ${i + 1} of ${item.photos.length}` : 'Photo';
                keys.push((await uploadPhoto(uri, 'messages', 1800, part => patch(item.id, { progress: `${label}, ${Math.round(part * 100)}%` }))).key);
            }
            patch(item.id, { progress: null });
            await sendMessage(other, item.text, keys);
            // The sent message takes the place of this one in the same moment.
            await queryClient.invalidateQueries({ queryKey: key });
            setOutbox(old => old.filter(entry => entry.id !== item.id));
            void queryClient.invalidateQueries({ queryKey: ['conversations'] });
        } catch (error) {
            if (__DEV__) console.warn('Message', error);
            patch(item.id, { failed: true, progress: null, reason: sayError(error, '') });
        }
    }, [key, other, patch]);

    const send = useCallback((text: string, photos: string[]) => {
        const item: Outgoing = { id: `sending-${next++}`, text, photos, created_at: new Date().toISOString(), failed: false, progress: null };
        setOutbox(old => [item, ...old]);
        void deliver(item);
    }, [deliver]);
    const retry = useCallback((item: Outgoing) => { patch(item.id, { failed: false, reason: '' }); void deliver({ ...item, failed: false }); }, [deliver, patch]);

    // Read means seen: the chat is open and the app is in front.
    const newest = messages.find(message => message.sender_id === other && !message.is_read)?.id;
    useEffect(() => {
        if (!newest) return;
        const read = () => {
            if (AppState.currentState !== 'active') return;
            markChatRead(me, other).then(() => { for (const name of ['unread', 'conversations']) void queryClient.invalidateQueries({ queryKey: [name] }); }).catch(() => undefined);
        };
        read();
        const listener = AppState.addEventListener('change', state => { if (state === 'active') read(); });
        return () => listener.remove();
    }, [me, newest, other]);
    useEffect(() => { setOpenChat(other); return () => setOpenChat(null); }, [other]);

    const waiting = useMemo(() => outbox.map((item): Message => ({
        id: item.id, sender_id: me, created_at: item.created_at, is_read: null,
        content: item.text || PHOTO_ONLY,
        files: item.photos.map((url, i) => ({ id: `${item.id}-${i}`, url, type: 'image', name: 'photo.jpg' })),
    })), [me, outbox]);
    return { ...query, messages, all: useMemo(() => [...waiting, ...messages], [messages, waiting]), outbox, send, retry };
}

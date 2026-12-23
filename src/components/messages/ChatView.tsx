import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { ArrowDown, ArrowLeft } from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import MemberLink from '@/features/moderation/MemberLink';
import MoreMenu from '@/features/moderation/MoreMenu';
import { useSafety } from '@/features/moderation/useSafety';
import { keepUrl } from '@/hooks/useAssetUrl';
import { errorText } from '@/lib/errors';
import { getConversationMessages, getMessageById, markConversationAsRead, sendMessage, PHOTO_ONLY, type Conversation } from '@/services/message';
import { supabase } from '@/services/supabase';
import type { Asset } from '@/types/database';
import { Avatar, Button, EmptyState, Skeleton } from '@/ui';
import { merge, place, preview, type ChatMessage } from './chat';
import MessageBubble from './MessageBubble';
import MessageInput from './MessageInput';

export type ChatMember = Conversation['otherUser'];

const PAGE = 50;
/** This close to the end counts as reading the newest message. */
const NEAR_END = 80;

function ChatMenu({ member }: { member: ChatMember }) {
    const { items, dialogs } = useSafety({ kind: 'member', id: member.id, author: member });
    return <><MoreMenu items={items} label={`${member.display_name}: menu`} />{dialogs}</>;
}

/** One chat, live. Give it `key={member.id}`: another member is another chat. */
export default function ChatView({ member, onBack }: { member: ChatMember; onBack?: () => void }) {
    const { user, profile } = useAuth();
    const me = user?.id;
    const them = member.id;
    const [messages, setMessages] = useState<ChatMessage[]>();
    const [hasOlder, setHasOlder] = useState(false);
    const [isLoadingOlder, setIsLoadingOlder] = useState(false);
    const [failed, setFailed] = useState(false);
    const [sendError, setSendError] = useState('');
    const [unseen, setUnseen] = useState(0);
    // For screen readers: only what arrives, not every older message that loads.
    const [heard, setHeard] = useState('');

    const scroller = useRef<HTMLDivElement>(null);
    const content = useRef<HTMLDivElement>(null);
    const atEnd = useRef(true);
    /** Where the reader was before older messages came in above. */
    const anchor = useRef<{ height: number; top: number } | null>(null);
    const known = useRef<ChatMessage[]>([]);
    known.current = messages ?? [];

    const toEnd = useCallback(() => {
        atEnd.current = true;
        setUnseen(0);
        scroller.current?.scrollTo({ top: scroller.current.scrollHeight, behavior: 'instant' });
    }, []);

    // Keeps the newest message in view while the reader is at the end: a new message, the
    // phone's keyboard, a growing text field. Anyone reading further up is left alone.
    useEffect(() => {
        if (!scroller.current || !content.current) return;
        const observer = new ResizeObserver(() => { if (atEnd.current) scroller.current?.scrollTo({ top: scroller.current.scrollHeight, behavior: 'instant' }); });
        observer.observe(scroller.current);
        observer.observe(content.current);
        return () => observer.disconnect();
    }, []);
    useLayoutEffect(() => {
        if (!anchor.current || !scroller.current) return;
        scroller.current.scrollTo({ top: scroller.current.scrollHeight - anchor.current.height + anchor.current.top, behavior: 'instant' });
        anchor.current = null;
    }, [messages]);

    const markRead = useCallback(() => {
        if (!me || document.visibilityState !== 'visible') return;
        void markConversationAsRead(me, them).catch(() => undefined);
    }, [me, them]);

    /** The newest page. Also after a phone slept: Realtime does not repeat what it missed. */
    const refresh = useCallback(async () => {
        if (!me) return;
        try {
            const found = await getConversationMessages(me, them, PAGE, 0);
            setHasOlder(before => known.current.length ? before : found.length >= PAGE);
            setMessages(before => merge(before ?? [], found));
            setFailed(false);
            markRead();
        } catch { if (!known.current.length) setFailed(true); }
    }, [me, them, markRead]);
    useEffect(() => { void refresh(); }, [refresh]);
    useEffect(() => {
        const onVisible = () => { if (document.visibilityState === 'visible') void refresh(); };
        document.addEventListener('visibilitychange', onVisible);
        window.addEventListener('online', onVisible);
        return () => { document.removeEventListener('visibilitychange', onVisible); window.removeEventListener('online', onVisible); };
    }, [refresh]);

    const loadOlder = async () => {
        if (!me || !hasOlder || isLoadingOlder) return;
        setIsLoadingOlder(true);
        try {
            const older = await getConversationMessages(me, them, PAGE, known.current.filter(message => !message.pending).length);
            if (scroller.current) anchor.current = { height: scroller.current.scrollHeight, top: scroller.current.scrollTop };
            setMessages(before => merge(before ?? [], older));
            setHasOlder(older.length >= PAGE);
        } catch { /* the button stays */ } finally { setIsLoadingOlder(false); }
    };
    const onScroll = () => {
        const box = scroller.current;
        if (!box) return;
        atEnd.current = box.scrollHeight - box.scrollTop - box.clientHeight < NEAR_END;
        if (atEnd.current && unseen) setUnseen(0);
        if (box.scrollTop < 200) void loadOlder();
    };

    useEffect(() => {
        if (!me) return;
        const timers: number[] = [];
        const bring = async (id: string, fromThem: boolean) => {
            const known_ = known.current.find(message => message.id === id);
            if (known_ && !fromThem) return;
            const found = await getMessageById(id);
            if (!found) return;
            setMessages(before => merge(before ?? [], [found]));
            if (!fromThem) return;
            if (!known_) setHeard(`${member.display_name}: ${preview(found)}`);
            if (!known_ && !atEnd.current) setUnseen(count => count + 1);
            markRead();
        };
        const table = { schema: 'public', table: 'messages' } as const;
        const channel = supabase.channel(`conversation-${them}`)
            .on('postgres_changes', { event: 'INSERT', ...table, filter: `sender_id=eq.${them},recipient_id=eq.${me}` }, payload => {
                void bring(payload.new.id, true);
                // Photos are stored a moment after their message.
                const waits = payload.new.content === PHOTO_ONLY ? [1200, 3000, 6000] : [2500];
                waits.forEach(wait => timers.push(window.setTimeout(() => {
                    if (!known.current.find(message => message.id === payload.new.id)?.assets?.length) void bring(payload.new.id, true);
                }, wait)));
            })
            // From another tab or phone of mine
            .on('postgres_changes', { event: 'INSERT', ...table, filter: `sender_id=eq.${me},recipient_id=eq.${them}` }, payload => void bring(payload.new.id, false))
            // They read it
            .on('postgres_changes', { event: 'UPDATE', ...table, filter: `sender_id=eq.${me},recipient_id=eq.${them}` }, payload => {
                const { id, is_read, read_at } = payload.new;
                setMessages(before => before?.map(message => message.id === id ? { ...message, is_read, read_at } : message));
            })
            .subscribe();
        return () => { timers.forEach(timer => window.clearTimeout(timer)); void supabase.removeChannel(channel); };
    }, [me, them, markRead, member.display_name]);

    const send = async (text: string, files: File[] = []) => {
        if (!me || !profile) return;
        setSendError('');
        const id = crypto.randomUUID();
        const local = files.map(file => URL.createObjectURL(file));
        const draft: ChatMessage = {
            id, pending: true, sender_id: me, recipient_id: them, content: text.trim() || PHOTO_ONLY, is_read: false, read_at: null, created_at: new Date().toISOString(),
            sender: { id: me, username: profile.username, display_name: profile.display_name, avatar_url: profile.avatar_url, is_online: true, membership_type: profile.membership_type },
            assets: files.map((file, index) => ({ id: `${id}-${index}`, asset_type: 'image', file_url: local[index], filename: file.name }) as Asset),
        };
        setMessages(before => merge(before ?? [], [draft]));
        toEnd();
        try {
            const saved = await sendMessage(them, text, files, id);
            // The photos are on this device already.
            saved.assets?.forEach((asset, index) => keepUrl(asset.file_url, local[index]));
            setMessages(before => merge(before ?? [], [saved]));
        } catch (error) {
            setMessages(before => before?.filter(message => message.id !== id));
            local.forEach(url => URL.revokeObjectURL(url));
            setSendError((error as { code?: string }).code
                ? errorText(error, 'Your message was not sent. This member may no longer be available.')
                : 'Your message was not sent. Check your connection and try again.');
            throw error;
        }
    };

    const placed = useMemo(() => place(messages ?? []), [messages]);
    const newestMine = messages?.filter(message => message.sender_id === me).pop();
    const Name = onBack ? 'h1' : 'h2';

    return (
        <section aria-label={`Chat with ${member.display_name}`} className="flex h-full min-h-0 flex-col bg-pb-bg/60">
            <header className="flex shrink-0 items-center gap-3 border-b border-pb-border bg-pb-surface px-3 py-2 sm:px-4">
                {onBack && <button type="button" aria-label="Back to conversations" onClick={onBack} className="-ml-2 flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-pb-muted hover:bg-pb-raised hover:text-pb-text"><ArrowLeft className="h-5 w-5" /></button>}
                <MemberLink person={member} className="flex min-w-0 flex-1 items-center gap-3 rounded-xl">
                    <Avatar name={member.display_name} src={member.avatar_url} size={40} online={!!member.is_online} />
                    <span className="min-w-0">
                        <Name className="truncate font-sans text-base font-semibold tracking-normal text-pb-text">{member.display_name}</Name>
                        <span className="block truncate text-xs text-pb-muted">{member.is_online ? 'Online' : `@${member.username}`}</span>
                    </span>
                </MemberLink>
                <ChatMenu member={member} />
            </header>

            <div className="relative min-h-0 flex-1">
                <div ref={scroller} data-scroller onScroll={onScroll} tabIndex={0} role="log" aria-live="off" aria-label="Messages"
                    className="h-full overflow-y-auto overscroll-contain px-3 [overflow-anchor:none] scrollbar-thin focus-visible:ring-inset focus-visible:ring-offset-0 sm:px-4">
                    <div ref={content} className="mx-auto flex min-h-full max-w-3xl flex-col justify-end pb-4">
                        {failed && <EmptyState title="This chat did not load. Check your connection." action={<Button onClick={() => void refresh()}>Try again</Button>} className="my-auto" />}
                        {!messages && !failed && (
                            <div role="status" aria-label="Loading messages" className="space-y-3">
                                {['w-48', 'ml-auto w-56', 'w-64', 'ml-auto w-40'].map(width => <Skeleton key={width} className={`h-10 ${width}`} rounded="rounded-2xl" />)}
                            </div>
                        )}
                        {messages?.length === 0 && <EmptyState title={`Say hello to ${member.display_name}. Only the two of you can read this chat.`} className="my-auto" />}
                        {hasOlder && <Button variant="ghost" className="mx-auto mt-3 min-h-11" disabled={isLoadingOlder} onClick={() => void loadOlder()}>{isLoadingOlder ? 'Loading…' : 'Older messages'}</Button>}
                        {placed.map(({ message, day, first, last }) => (
                            <div key={message.id}>
                                {day && <p className="eyebrow mt-6 flex items-center gap-3 before:h-px before:flex-1 before:bg-pb-border after:h-px after:flex-1 after:bg-pb-border">{day}</p>}
                                <MessageBubble message={message} isSent={message.sender_id === me} first={first} last={last}
                                    status={message.id !== newestMine?.id ? undefined : message.pending ? 'Sending…' : message.is_read ? 'Read' : 'Sent'} />
                            </div>
                        ))}
                    </div>
                </div>
                <p className="sr-only" aria-live="polite">{heard}</p>
                {unseen > 0 && (
                    <div className="absolute inset-x-0 bottom-3 flex justify-center">
                        <Button className="min-h-11 rounded-full" onClick={toEnd}><ArrowDown className="h-4 w-4" />{unseen} new {unseen === 1 ? 'message' : 'messages'}</Button>
                    </div>
                )}
            </div>

            {sendError && <p role="alert" className="shrink-0 border-t border-danger bg-danger/10 px-4 py-2 text-sm text-pb-text">{sendError}</p>}
            <div className="shrink-0"><MessageInput draftKey={`${me}:${them}`} onSend={send} /></div>
        </section>
    );
}

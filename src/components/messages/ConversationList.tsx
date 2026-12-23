import { useCallback, useEffect, useState } from 'react';
import { SquarePen } from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { onPeopleChanged } from '@/features/moderation/api';
import { getConversations, type Conversation } from '@/services/message';
import { supabase } from '@/services/supabase';
import { Button, EmptyState, Skeleton } from '@/ui';
import ConversationItem from './ConversationItem';

interface ConversationListProps {
    onSelect: (member: Conversation['otherUser']) => void;
    selectedId?: string;
    onNewMessage: () => void;
}

/** Every chat, the newest first, live. */
export default function ConversationList({ onSelect, selectedId, onNewMessage }: ConversationListProps) {
    const userId = useAuth().user?.id;
    const [conversations, setConversations] = useState<Conversation[]>();
    const [failed, setFailed] = useState(false);

    const load = useCallback(async () => {
        if (!userId) return;
        try { setConversations(await getConversations(userId)); setFailed(false); } catch { setFailed(true); }
    }, [userId]);
    useEffect(() => { void load(); }, [load]);
    useEffect(() => onPeopleChanged(() => void load()), [load]);

    useEffect(() => {
        if (!userId) return;
        let timer: number | undefined;
        // A read chat changes many rows at once: one look is enough.
        const soon = () => { window.clearTimeout(timer); timer = window.setTimeout(() => void load(), 150); };
        const table = { schema: 'public', table: 'messages' } as const;
        const channel = supabase.channel(`user-messages-${userId}`)
            .on('postgres_changes', { event: 'INSERT', ...table, filter: `recipient_id=eq.${userId}` }, soon)
            .on('postgres_changes', { event: 'UPDATE', ...table, filter: `recipient_id=eq.${userId}` }, soon)
            .on('postgres_changes', { event: 'INSERT', ...table, filter: `sender_id=eq.${userId}` }, soon)
            .subscribe();
        const onVisible = () => { if (document.visibilityState === 'visible') soon(); };
        document.addEventListener('visibilitychange', onVisible);
        return () => { window.clearTimeout(timer); document.removeEventListener('visibilitychange', onVisible); void supabase.removeChannel(channel); };
    }, [userId, load]);

    return (
        <section aria-label="Chats" className="flex h-full flex-col border-pb-border bg-pb-surface/60 md:border-r">
            <div className="flex shrink-0 items-center justify-between gap-2 px-4 pb-2 pt-4">
                <h1 className="text-2xl text-pb-text">Messages</h1>
                <button type="button" onClick={onNewMessage} aria-label="New message" title="New message" className="-mr-2 flex h-11 w-11 items-center justify-center rounded-xl text-pb-accent-text hover:bg-pb-raised"><SquarePen className="h-5 w-5" /></button>
            </div>
            <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-2 pb-3 scrollbar-thin">
                {failed && <div className="space-y-3 px-2 py-3 text-sm text-pb-text"><p role="alert">Your chats did not load.</p><Button variant="secondary" className="min-h-11" onClick={() => void load()}>Try again</Button></div>}
                {!conversations && !failed && <div role="status" aria-label="Loading chats" className="space-y-1">{[1, 2, 3, 4].map(n => <Skeleton key={n} className="h-[4.5rem] w-full" rounded="rounded-xl" />)}</div>}
                {conversations?.length === 0 && <EmptyState title="No chats yet. Write to a member you want to work with." action={<Button className="min-h-11" onClick={onNewMessage}>New message</Button>} />}
                {conversations && conversations.length > 0 && (
                    <ul className="space-y-1">
                        {conversations.map(conversation => (
                            <li key={conversation.otherUser.id}><ConversationItem conversation={conversation} isSelected={selectedId === conversation.otherUser.id} onClick={() => onSelect(conversation.otherUser)} /></li>
                        ))}
                    </ul>
                )}
            </div>
        </section>
    );
}

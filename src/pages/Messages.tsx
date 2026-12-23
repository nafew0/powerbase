import { useEffect, useState, type CSSProperties } from 'react';
import { useLocation, useNavigate, useParams } from 'react-router-dom';
import ChatView, { type ChatMember } from '@/components/messages/ChatView';
import ConversationList from '@/components/messages/ConversationList';
import EmptyChatState from '@/components/messages/EmptyChatState';
import NewMessageModal from '@/components/messages/NewMessageModal';
import { useAuth } from '@/contexts/AuthContext';
import { onPeopleChanged } from '@/features/moderation/api';
import { useMediaQuery } from '@/hooks';
import { supabase } from '@/services/supabase';
import { Button, EmptyState, Skeleton } from '@/ui';

const TOP_BAR = 64;

/** The part of the screen above a phone's keyboard. Null while the browser does not say, or while the page is zoomed. */
function useVisibleArea(active: boolean) {
    const [area, setArea] = useState<{ top: number; height: number } | null>(null);
    useEffect(() => {
        const view = window.visualViewport;
        if (!active || !view) return;
        const measure = () => setArea(view.scale > 1.01 ? null : { top: view.offsetTop, height: view.height });
        measure();
        view.addEventListener('resize', measure);
        view.addEventListener('scroll', measure);
        return () => { view.removeEventListener('resize', measure); view.removeEventListener('scroll', measure); };
    }, [active]);
    return area;
}

/** The member from the address. The list and the search bring them along, so the chat opens at once; the database has the last word. */
function useMember(userId?: string): ChatMember | null | undefined {
    const brought = (useLocation().state as { member?: ChatMember } | null)?.member;
    const known = brought && brought.id === userId ? brought : undefined;
    const me = useAuth().user?.id;
    const [found, setFound] = useState<{ id: string; member: ChatMember | null }>();
    useEffect(() => {
        if (!userId) return;
        let active = true;
        void supabase.from('profiles').select('id, username, display_name, avatar_url, is_online, last_seen_at, membership_type').eq('id', userId).maybeSingle()
            .then(({ data, error }) => { if (active && !error) setFound({ id: userId, member: data }); });
        return () => { active = false; };
    }, [userId]);
    if (!userId) return undefined;
    if (userId === me) return null;
    return found?.id === userId ? found.member : known;
}

export default function Messages() {
    const { userId } = useParams<{ userId?: string }>();
    const navigate = useNavigate();
    const fromList = !!(useLocation().state as { fromList?: boolean } | null)?.fromList;
    const isPhone = useMediaQuery('(max-width: 767px)');
    const member = useMember(userId);
    const [isPicking, setIsPicking] = useState(false);
    const area = useVisibleArea(!!userId);

    // The open chat belongs to someone who was just blocked.
    useEffect(() => onPeopleChanged(memberId => { if (memberId === userId) navigate('/messages', { replace: true }); }), [userId, navigate]);

    const open = (next: Pick<ChatMember, 'id' | 'username' | 'display_name' | 'avatar_url'>) =>
        navigate(`/messages/${next.id}`, { state: { member: next, fromList: !userId || fromList }, replace: !!userId });
    // Back in the history when the list is there, so the phone's own back button does not visit it twice.
    const back = () => fromList ? navigate(-1) : navigate('/messages', { replace: true });

    const isTouch = useMediaQuery('(pointer: coarse)');
    const keyboard = isTouch && !!area && window.innerHeight - area.height > 120;
    // On a phone a chat takes the whole screen, and shrinks to what the keyboard leaves.
    const box: CSSProperties | undefined = isPhone ? (area ? { top: area.top, height: area.height } : undefined)
        : keyboard ? { maxHeight: area.height - TOP_BAR } : undefined;

    const chat = !userId ? <EmptyChatState onNewMessage={() => setIsPicking(true)} />
        : member ? <ChatView key={member.id} member={member} onBack={isPhone ? back : undefined} />
            : member === null ? <div className="flex h-full items-center justify-center"><EmptyState title="This chat is not available. The member may have left PowerBase." action={<Button className="min-h-11" onClick={() => navigate('/messages', { replace: true })}>All chats</Button>} /></div>
                : <div role="status" aria-label="Loading the chat" className="space-y-4 p-4"><Skeleton className="h-10 w-48" /><Skeleton className="h-10 w-64" rounded="rounded-2xl" /></div>;

    return (
        <div className="flex min-h-0 flex-1" style={isPhone ? undefined : box}>
            {!(isPhone && userId) && (
                <div className="w-full shrink-0 md:w-80 lg:w-96"><ConversationList selectedId={userId} onSelect={open} onNewMessage={() => setIsPicking(true)} /></div>
            )}
            {isPhone ? userId && <div className={`fixed inset-x-0 z-[60] bg-pb-bg pt-[env(safe-area-inset-top)] ${area ? '' : 'inset-y-0'}`} style={box}>{chat}</div>
                : <div className="min-w-0 flex-1">{chat}</div>}
            <NewMessageModal isOpen={isPicking} onClose={() => setIsPicking(false)} onUserSelect={open} />
        </div>
    );
}

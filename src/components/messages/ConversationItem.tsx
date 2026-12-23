import { useAuth } from '@/contexts/AuthContext';
import type { Conversation } from '@/services/message';
import { Avatar } from '@/ui';
import { preview, shortTime } from './chat';

interface ConversationItemProps {
    conversation: Conversation;
    isSelected: boolean;
    onClick: () => void;
}

export default function ConversationItem({ conversation, isSelected, onClick }: ConversationItemProps) {
    const { user } = useAuth();
    const { otherUser, lastMessage, unreadCount, lastMessageAt } = conversation;
    const unread = unreadCount > 0;
    return (
        <button type="button" onClick={onClick} aria-current={isSelected ? 'true' : undefined}
            className={`flex w-full items-center gap-3 rounded-xl border px-3 py-3 text-left transition-colors ${isSelected ? 'border-pb-accent/50 bg-pb-accent/10' : 'border-transparent hover:bg-pb-raised/60'}`}>
            <Avatar name={otherUser.display_name} src={otherUser.avatar_url} size={48} online={!!otherUser.is_online} />
            <span className="min-w-0 flex-1">
                <span className="flex items-baseline justify-between gap-2">
                    <span className="truncate text-sm font-semibold text-pb-text">{otherUser.display_name}</span>
                    <time dateTime={lastMessageAt} className={`shrink-0 text-xs ${unread ? 'font-semibold text-pb-accent-text' : 'text-pb-muted'}`}>{shortTime(new Date(lastMessageAt))}</time>
                </span>
                <span className="mt-0.5 flex items-center justify-between gap-2">
                    <span className={`truncate text-sm ${unread ? 'font-medium text-pb-text' : 'text-pb-muted'}`}>{preview(lastMessage, user?.id)}</span>
                    {unread && <span className="flex h-5 min-w-5 shrink-0 items-center justify-center rounded-full bg-pb-accent px-1.5 text-xs font-semibold text-pb-on-accent num">{unreadCount > 9 ? '9+' : unreadCount}<span className="sr-only"> unread</span></span>}
                </span>
            </span>
        </button>
    );
}

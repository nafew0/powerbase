import { MessageSquare } from 'lucide-react';
import { Button, EmptyState } from '@/ui';

/** Beside the list on wide screens, until a chat is open. */
export default function EmptyChatState({ onNewMessage }: { onNewMessage: () => void }) {
    return (
        <div className="flex h-full items-center justify-center">
            <EmptyState icon={<MessageSquare className="h-10 w-10 text-pb-accent-text" aria-hidden="true" />} title="Choose a chat, or write to another member." action={<Button variant="secondary" className="min-h-11" onClick={onNewMessage}>New message</Button>} />
        </div>
    );
}

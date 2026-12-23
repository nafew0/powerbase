import { formatDistanceToNow } from 'date-fns';

/** "just now", "5 minutes ago", "2 days ago". */
export function timeAgo(date: string | null | undefined): string {
    const then = date ? new Date(date) : new Date();
    return Date.now() - then.getTime() < 60_000 ? 'just now' : formatDistanceToNow(then, { addSuffix: true });
}

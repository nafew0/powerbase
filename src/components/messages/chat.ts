import { format, isToday, isYesterday, isThisYear, differenceInCalendarDays } from 'date-fns';
import { PHOTO_ONLY, type MessageWithSender } from '@/services/message';

export interface ChatMessage extends MessageWithSender { pending?: boolean }

/** Messages by one person within this time stand together, with one time under them. */
const TOGETHER_MS = 5 * 60_000;
const at = (message: ChatMessage) => new Date(message.created_at ?? Date.now());

export const dayLabel = (date: Date) => isToday(date) ? 'Today' : isYesterday(date) ? 'Yesterday' : format(date, isThisYear(date) ? 'EEEE, MMMM d' : 'EEEE, MMMM d, yyyy');
/** For the list of chats: 2:14 PM, Yesterday, Mon, Dec 3. */
export const shortTime = (date: Date, now = new Date()) => isToday(date) ? format(date, 'h:mm a') : isYesterday(date) ? 'Yesterday'
    : differenceInCalendarDays(now, date) < 7 ? format(date, 'EEE') : format(date, isThisYear(date) ? 'MMM d' : 'MMM d, yyyy');

export interface Placed { message: ChatMessage; day?: string; first: boolean; last: boolean }

/** Where a day starts, and which messages stand together. */
export function place(messages: ChatMessage[]): Placed[] {
    const apart = (a: ChatMessage | undefined, b: ChatMessage | undefined) => !a || !b || a.sender_id !== b.sender_id
        || at(b).getTime() - at(a).getTime() > TOGETHER_MS || at(a).toDateString() !== at(b).toDateString();
    return messages.map((message, index) => {
        const before = messages[index - 1];
        return {
            message,
            day: !before || at(before).toDateString() !== at(message).toDateString() ? dayLabel(at(message)) : undefined,
            first: apart(before, message),
            last: apart(message, messages[index + 1]),
        };
    });
}

/** Adds or replaces by id, oldest first. */
export function merge(messages: ChatMessage[], found: ChatMessage[]): ChatMessage[] {
    const all = new Map(messages.map(message => [message.id, message]));
    for (const message of found) {
        const known = all.get(message.id);
        // A copy that was read before its photos were stored does not take them away again.
        all.set(message.id, message.assets?.length || !known?.assets?.length ? message : { ...message, assets: known.assets });
    }
    return [...all.values()].sort((a, b) => at(a).getTime() - at(b).getTime());
}

/** One line for the list of chats. */
export const preview = (message: MessageWithSender, me?: string) => `${message.sender_id === me ? 'You: ' : ''}${message.content === PHOTO_ONLY ? 'Photo' : message.content}`;

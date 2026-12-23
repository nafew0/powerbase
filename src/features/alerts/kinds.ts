import {
    AtSign, Bell, CalendarClock, CalendarPlus, CircleCheck, ClipboardList, Coins, EyeOff, Flag, Flame, Heart, Inbox, Mail, Megaphone, MessageCircle, Reply,
    Sprout, Star, UserPlus, Users, type LucideIcon,
} from 'lucide-react';
import { commentLink } from '@/lib/commentLink';
import type { NotificationType } from '@/types/database';

/** gold: something to do or to know today. calm: everything else. warning: about the rules. */
type Tone = 'gold' | 'calm' | 'warning';
interface AlertKind { icon: LucideIcon; tone: Tone; /** Read by screen readers before the sentence. */ label: string }

const KINDS: Partial<Record<NotificationType, AlertKind>> = {
    new_comment: { icon: MessageCircle, tone: 'calm', label: 'Comment' },
    comment_reply: { icon: Reply, tone: 'calm', label: 'Reply' },
    mention: { icon: AtSign, tone: 'calm', label: 'Mention' },
    new_reaction: { icon: Heart, tone: 'calm', label: 'Reaction' },
    new_follower: { icon: UserPlus, tone: 'calm', label: 'Follower' },
    new_message: { icon: Mail, tone: 'calm', label: 'Message' },
    group_invite: { icon: Users, tone: 'calm', label: 'Invitation' },
    group_join: { icon: Users, tone: 'calm', label: 'New member' },
    announcement: { icon: Megaphone, tone: 'gold', label: 'Announcement' },
    new_event: { icon: CalendarPlus, tone: 'calm', label: 'New event' },
    event_reminder: { icon: CalendarClock, tone: 'gold', label: 'Event reminder' },
    streak_reminder: { icon: Flame, tone: 'gold', label: 'Streak' },
    week_one: { icon: Sprout, tone: 'gold', label: 'First weeks' },
    points_report: { icon: Coins, tone: 'calm', label: 'Points' },
    application_decision: { icon: CircleCheck, tone: 'gold', label: 'Membership' },
    request_routed: { icon: Inbox, tone: 'gold', label: 'Request' },
    request_open: { icon: Inbox, tone: 'calm', label: 'Request' },
    request_interest: { icon: ClipboardList, tone: 'gold', label: 'Request' },
    request_recommendation: { icon: Star, tone: 'gold', label: 'Recommendation' },
    request_follow_up: { icon: ClipboardList, tone: 'calm', label: 'Request' },
    content_report: { icon: Flag, tone: 'warning', label: 'Report' },
    moderation_notice: { icon: EyeOff, tone: 'warning', label: 'From the admins' },
};
const OTHER: AlertKind = { icon: Bell, tone: 'calm', label: 'Alert' };

export const alertKind = (type: string): AlertKind => KINDS[type as NotificationType] ?? OTHER;

/**
 * Only addresses inside PowerBase. A few old alerts have none. An alert about a
 * comment opens the post or lesson at that comment: its source is not the page itself.
 */
export function alertLink({ link, source_id }: Pick<AlertRowData, 'link' | 'source_id'>): string | null {
    if (!link || !/^\/(?!\/)/.test(link)) return null;
    const isPost = link.startsWith('/post/');
    const isLesson = link.startsWith('/classrooms/') && link.includes('?lesson=');
    return source_id && (isPost || isLesson) && !link.includes(source_id) ? commentLink(link, source_id) : link;
}

export interface AlertRowData { id: string; type: string; title: string; message: string | null; link: string | null; source_id: string | null; is_read: boolean | null; created_at: string | null }

const dayKey = (date: Date) => `${date.getFullYear()}-${date.getMonth()}-${date.getDate()}`;

/** Newest first, one group per day on this device's clock. */
export function groupByDay<T extends { created_at: string | null }>(alerts: T[], now = new Date()): { label: string; alerts: T[] }[] {
    const today = dayKey(now);
    const yesterday = dayKey(new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1));
    const groups: { key: string; label: string; alerts: T[] }[] = [];
    for (const alert of alerts) {
        const date = new Date(alert.created_at ?? now);
        const key = dayKey(date);
        const last = groups[groups.length - 1];
        if (last?.key === key) { last.alerts.push(alert); continue; }
        const label = key === today ? 'Today' : key === yesterday ? 'Yesterday'
            : date.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric', ...(date.getFullYear() === now.getFullYear() ? {} : { year: 'numeric' }) });
        groups.push({ key, label, alerts: [alert] });
    }
    return groups;
}

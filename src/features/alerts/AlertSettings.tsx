import { useEffect, useState } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import { supabase } from '@/services/supabase';
import type { Tables, TablesInsert } from '@/types';
import { Card, Skeleton } from '@/ui';

type Row = Tables<'notification_preferences'>;
type Key = { [K in keyof Row]: K extends `notify_${string}` | `email_${string}` ? K : never }[keyof Row];
interface Line { label: string; hint: string; alert?: Key | 'always'; email?: Key | 'always'; admins?: boolean }

// Email starts on for what needs an answer, and off for the daily streak.
const OFF_AT_FIRST: Key[] = ['email_streak'];
const GROUPS: { title: string; lines: Line[] }[] = [
    { title: 'Conversations', lines: [
        { label: 'Comments', hint: 'On your posts', alert: 'notify_comments', email: 'email_comments' },
        { label: 'Replies', hint: 'To your comments', alert: 'notify_replies', email: 'email_replies' },
        { label: 'Mentions', hint: 'Someone writes @you', alert: 'notify_mentions', email: 'email_mentions' },
        { label: 'Chat messages', hint: 'An email only when a message waits for ten minutes', alert: 'notify_messages', email: 'email_messages' },
        { label: 'Reactions', hint: 'On your posts and comments', alert: 'notify_reactions' },
    ] },
    { title: 'Business', lines: [
        { label: 'Service requests', hint: 'Requests for you, answers to yours, recommendations and follow-ups', alert: 'always', email: 'email_requests' },
    ] },
    { title: 'Community', lines: [
        { label: 'Announcements', hint: 'News and posts that an admin pins', alert: 'notify_announcements', email: 'email_announcements' },
        { label: 'Events', hint: 'New events, and a reminder an hour before one you answered. Only the reminder is emailed', alert: 'notify_events', email: 'email_events' },
        { label: 'Streak reminder', hint: 'At 8 pm Eastern, when your streak would end that night', alert: 'notify_streak', email: 'email_streak' },
    ] },
    { title: 'Your membership', lines: [
        { label: 'Your first weeks', hint: 'How your first two weeks go', alert: 'always', email: 'email_week_one' },
        { label: 'Decisions and warnings', hint: 'Your application, and messages from the admins about the rules', alert: 'always', email: 'always' },
        { label: 'New reports', hint: 'For admins', alert: 'always', email: 'email_reports', admins: true },
    ] },
];

/** Settings, Notifications. Each switch saves at once. */
export default function AlertSettings() {
    const { user, isPlatformAdmin } = useAuth();
    const userId = user?.id;
    const [choices, setChoices] = useState<Partial<Record<Key, boolean>>>();
    const [error, setError] = useState('');
    useEffect(() => {
        if (!userId) return;
        let active = true;
        void supabase.from('notification_preferences').select('*').eq('user_id', userId).maybeSingle().then(({ data, error }) => {
            if (!active) return;
            if (error) setError('Your choices did not load. Please reload the page.');
            else setChoices((data ?? {}) as Partial<Record<Key, boolean>>);
        });
        return () => { active = false; };
    }, [userId]);

    const isOn = (key: Key) => choices?.[key] ?? !OFF_AT_FIRST.includes(key);
    async function change(key: Key, value: boolean) {
        if (!userId) return;
        setError('');
        setChoices(before => ({ ...before, [key]: value }));
        const { error } = await supabase.from('notification_preferences').upsert({ user_id: userId, [key]: value, updated_at: new Date().toISOString() } as TablesInsert<'notification_preferences'>, { onConflict: 'user_id' });
        if (error) {
            setChoices(before => ({ ...before, [key]: !value }));
            setError('That was not saved. Please try again.');
        }
    }

    return (
        <div className="space-y-5 text-sm text-pb-text">
            <p className="text-pb-muted">Choose what reaches you in Alerts and by email. Phone notifications have their own switches in the PowerBase app.</p>
            {error && <p role="alert" className="text-danger">{error}</p>}
            {!choices && !error && <Skeleton className="h-96 w-full" rounded="rounded-2xl" />}
            {choices && GROUPS.map(group => (
                <Card key={group.title}>
                    <div className="grid grid-cols-[minmax(0,1fr)_3.25rem_3.25rem] items-center gap-x-3">
                        <h2 className="text-lg font-semibold">{group.title}</h2>
                        <span className="text-center text-xs text-pb-muted" aria-hidden="true">Alert</span>
                        <span className="text-center text-xs text-pb-muted" aria-hidden="true">Email</span>
                        {group.lines.filter(line => !line.admins || isPlatformAdmin).map(line => (
                            <div key={line.label} className="col-span-3 grid grid-cols-subgrid items-center border-t border-pb-border py-2 first-of-type:mt-3">
                                <div className="min-w-0"><p className="font-medium">{line.label}</p><p className="text-xs text-pb-muted">{line.hint}</p></div>
                                <Toggle value={line.alert} label={`${line.label}: alert`} isOn={isOn} onChange={change} />
                                <Toggle value={line.email} label={`${line.label}: email`} isOn={isOn} onChange={change} />
                            </div>
                        ))}
                    </div>
                </Card>
            ))}
        </div>
    );
}

function Toggle({ value, label, isOn, onChange }: { value?: Key | 'always'; label: string; isOn: (key: Key) => boolean; onChange: (key: Key, value: boolean) => void }) {
    if (!value) return <span className="text-center text-pb-muted"><span aria-hidden="true">–</span><span className="sr-only">{label}: never</span></span>;
    if (value === 'always') return <span className="text-center text-xs text-pb-muted"><span className="sr-only">{label}: </span>Always</span>;
    const checked = isOn(value);
    return (
        <button type="button" role="switch" aria-checked={checked} aria-label={label} onClick={() => onChange(value, !checked)} className="flex h-11 items-center justify-center rounded-xl">
            <span className={`relative h-6 w-11 rounded-full border transition-colors duration-200 ${checked ? 'border-pb-accent bg-pb-accent' : 'border-pb-muted/50 bg-pb-raised'}`} aria-hidden="true">
                <span className={`absolute left-0.5 top-0.5 h-[1.125rem] w-[1.125rem] rounded-full transition-transform duration-200 ease-out-expo ${checked ? 'translate-x-5 bg-pb-on-accent' : 'bg-pb-muted'}`} />
            </span>
        </button>
    );
}

import { supabase } from '@/services/supabase';

// The five weekly numbers of document 17. The database counts (admin_metrics in
// the P9 migration); this file turns the counts into goals and plain sentences.

export interface Week {
    /** Monday, New York time. */
    week: string;
    running: boolean;
    members: number;
    requests: number;
    answered: number;
    asked: number;
    connected: number;
    finished: number;
    returned: number;
    /** Null before it was measured. */
    admin_minutes: number | null;
}
export interface Metrics { visits_since: string | null; admin_since: string | null; weeks: Week[] }
export interface Source { code: string | null; label: string; applied: number; approved: number; waiting: number; applied_recent: number; approved_recent: number }
export interface InviteSource { label: string; sent: number; joined: number; waiting: number; sent_recent: number; joined_recent: number }
export interface Sources { since: string; sources: Source[]; invites: InviteSource[] }
interface Pile { count: number; oldest: string | null }
/** `reports` arrives with P8. */
export interface Waiting { applications: Pile; points: Pile; week_one: Pile; requests: Pile & { with_holder: number }; reports?: Pile }

async function read<T>(name: 'admin_metrics' | 'admin_sources' | 'admin_waiting'): Promise<T> {
    const { data, error } = await supabase.rpc(name);
    if (error) throw new Error(error.message);
    return data as unknown as T;
}
export const getMetrics = () => read<Metrics>('admin_metrics');
export const getSources = () => read<Sources>('admin_sources');
export const getWaiting = () => read<Waiting>('admin_waiting');

const count = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
export const weekName = (monday: string) => new Date(`${monday}T12:00:00Z`).toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' });
export function duration(minutes: number): string {
    const hours = Math.floor(minutes / 60), rest = Math.round(minutes % 60);
    return hours ? `${hours} h${rest ? ` ${rest} min` : ''}` : `${rest} min`;
}

export interface Metric {
    key: 'members' | 'answered' | 'connected' | 'returned' | 'admin';
    title: string;
    goal: number;
    goalText: string;
    /** Admin time is the one number that should stay low. */
    lowerIsBetter?: boolean;
    /** The number of a week, or null when there is nothing to count. */
    value: (week: Week) => number | null;
    show: (value: number) => string;
    /** The counts behind it: "3 of 4 requests". */
    counts: (week: Week) => string;
    sentence: (week: Week) => string;
    /** Why it can be low and what helps. */
    advice: string;
    nothing: string;
}

const share = (part: number, whole: number) => whole ? Math.round(part / whole * 100) : null;
const percent = (value: number) => `${value}%`;

export const METRICS: Metric[] = [
    {
        key: 'members', title: 'Approved members', goal: 100, goalText: '100',
        value: week => week.members, show: String, counts: week => count(week.members, 'member'),
        sentence: week => week.members >= 100 ? `PowerBase had ${count(week.members, 'approved member')}, and the goal was 100.` : `PowerBase had ${count(week.members, 'approved member')}. ${100 - week.members} more and you reach 100.`,
        advice: 'Admins and removed members are not in this number.', nothing: 'No approved members yet.',
    },
    {
        key: 'answered', title: 'Requests answered in 48 hours', goal: 70, goalText: '70%',
        value: week => share(week.answered, week.requests), show: percent, counts: week => `${week.answered} of ${count(week.requests, 'request')}`,
        sentence: week => `${week.answered} of ${count(week.requests, 'request')} had at least one interested member within 48 hours.`,
        advice: 'When this is low, bring in more people with the trades that buyers ask for.', nothing: 'No finished week has a request to count yet.',
    },
    {
        key: 'connected', title: 'Buyers who talked to someone', goal: 30, goalText: '30%',
        value: week => share(week.connected, week.asked), show: percent, counts: week => `${week.connected} of ${count(week.asked, 'request')}`,
        sentence: week => `for ${week.connected} of ${count(week.asked, 'request')}, the buyer told us they talked to someone.`,
        advice: 'We ask on day 3 and day 7, so the last two weeks can still go up. When people answer but nobody talks, make profiles clearer and contact easier.', nothing: 'No finished week has a request to count yet.',
    },
    {
        key: 'returned', title: 'Back in their second week', goal: 40, goalText: '40%',
        value: week => share(week.returned, week.finished), show: percent, counts: week => `${week.returned} of ${count(week.finished, 'new member')}`,
        sentence: week => `${count(week.finished, 'new member')} finished the second week, and ${week.returned === week.finished && week.finished > 1 ? 'all of them' : week.returned === 0 ? 'none of them' : week.finished === 1 ? 'they' : `${week.returned} of them`} opened PowerBase during it.`,
        advice: 'Counts days 8 to 14 after approval, in the app or on the web.', nothing: 'No new member had finished a second week when last week ended.',
    },
    {
        key: 'admin', title: 'Admin time', goal: 180, goalText: 'under 3 h', lowerIsBetter: true,
        value: week => week.admin_minutes, show: duration, counts: week => duration(week.admin_minutes ?? 0),
        sentence: week => `together, admins used the admin pages for ${duration(week.admin_minutes ?? 0)}.`,
        advice: 'Minutes with an admin page open and in use, all admins together. Chats, calls and emails are not in it.', nothing: 'Not measured yet.',
    },
];

export const onGoal = (metric: Metric, value: number) => metric.lowerIsBetter ? value < metric.goal : value >= metric.goal;

export interface Reading { week: Week; value: number; good: boolean; /** The week just finished, not an older one. */ latest: boolean; goodWeeks: number; countedWeeks: number }
/** The newest finished week that has something to count, and how the last four such weeks went. */
export function reading(metric: Metric, weeks: Week[]): Reading | null {
    const finished = weeks.filter(week => !week.running);
    const counted = finished.filter(week => metric.value(week) !== null);
    const week = counted[counted.length - 1];
    if (!week) return null;
    const value = metric.value(week)!;
    const four = counted.slice(-4);
    return {
        week, value, good: onGoal(metric, value), latest: week === finished[finished.length - 1],
        goodWeeks: four.filter(item => onGoal(metric, metric.value(item)!)).length, countedWeeks: four.length,
    };
}

import { useCallback, useEffect, useState } from 'react';
import { BookOpen, CalendarCheck, Check, ChevronRight, ClipboardList, Coins, Flag, MailPlus, Megaphone, QrCode, RefreshCw, TriangleAlert, UserCheck, type LucideIcon } from 'lucide-react';
import { Link } from 'react-router-dom';
import { PB_FEATURES } from '@/config/features';
import { supabase } from '@/services/supabase';
import { Avatar, Button, Card, EmptyState, Skeleton, tell } from '@/ui';
import { AdminPage } from '../join/shared';
import { METRICS, getMetrics, getWaiting, reading, type Metrics, type Waiting } from './metrics';

interface Winner { user_id: string; display_name: string; avatar_url: string; points: number; rank: number; week: string }

/** Admin, first page: what waits for a decision, then how the week is going. */
export default function AdminDashboardPage() {
    return <AdminPage title="Today"><Today /></AdminPage>;
}

const s = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
/** One line per pile. A pile without a key in the answer is not built yet and is left out. */
const PILES: { key: keyof Waiting; to: string; icon: LucideIcon; words: (n: number, all: Waiting) => string; clear: string }[] = [
    { key: 'applications', to: '/admin/applications', icon: UserCheck, words: n => `${s(n, 'application')} to approve or decline`, clear: 'Applications' },
    { key: 'reports', to: '/admin/reports', icon: Flag, words: n => `${s(n, 'report')} to review`, clear: 'Reports' },
    { key: 'week_one', to: '/admin/week-one', icon: CalendarCheck, words: n => `${s(n, 'member')} to decide about after the first weeks`, clear: 'First-week decisions' },
    {
        key: 'requests', to: '/admin/requests?status=waiting', icon: ClipboardList, clear: 'Requests without an answer',
        words: (n, all) => `${s(n, 'request')} without an interested member${all.requests.with_holder ? `. ${all.requests.with_holder === n ? (n === 1 ? 'It is' : 'All are') : `${all.requests.with_holder} ${all.requests.with_holder === 1 ? 'is' : 'are'}`} still with the badge holder` : ''}`,
    },
    { key: 'points', to: '/admin/points', icon: Coins, words: n => `${s(n, 'question')} about points to answer`, clear: 'Questions about points' },
];
function since(at: string | null): string {
    if (!at) return '';
    const hours = Math.floor((Date.now() - Date.parse(at)) / 3_600_000);
    return hours < 1 ? 'Just came in' : hours < 24 ? `Oldest: ${s(hours, 'hour')} ago` : `Oldest: ${s(Math.floor(hours / 24), 'day')} ago`;
}

const SHORTCUTS = [
    { to: '/admin/invites', label: 'Invite someone', icon: MailPlus, on: PB_FEATURES.adminInvites },
    { to: '/admin/qr', label: 'Make a QR code', icon: QrCode, on: PB_FEATURES.adminQr },
    { to: '/admin/announcements', label: 'Write an announcement', icon: Megaphone, on: true },
    { to: '/admin/library', label: 'Edit a guide', icon: BookOpen, on: PB_FEATURES.library },
].filter(item => item.on);

function Today() {
    const [waiting, setWaiting] = useState<Waiting>();
    const [metrics, setMetrics] = useState<Metrics>();
    const [winners, setWinners] = useState<Winner[]>();
    const [failed, setFailed] = useState(false);
    const load = useCallback(async () => {
        setFailed(false);
        // The two small cards may fail without hiding what needs a decision.
        void getMetrics().then(setMetrics, () => undefined);
        void supabase.rpc('weekly_results').then(({ data }) => setWinners(((data ?? []) as Winner[]).filter(row => row.rank <= 5)));
        try { setWaiting(await getWaiting()); } catch { setFailed(true); }
    }, []);
    useEffect(() => { void load(); }, [load]);

    const piles = waiting ? PILES.filter(pile => waiting[pile.key]) : [];
    const open = piles.filter(pile => waiting![pile.key]!.count > 0);
    const clear = piles.filter(pile => waiting![pile.key]!.count === 0);

    async function copyWinners() {
        if (!winners?.length) return;
        const text = `Last week’s top five:\n${winners.map(row => `${row.rank}. ${row.display_name}, ${row.points} points`).join('\n')}`;
        try { await navigator.clipboard.writeText(text); tell('Copied. Paste it into a post and pin it.'); } catch { tell('Your browser did not allow copying.', { bad: true }); }
    }
    return <>
        <Card padded={false}>
            <div className="flex items-center justify-between gap-3 border-b border-pb-border px-5 py-3">
                <h2 className="text-lg">Waiting for you</h2>
                <Button variant="ghost" className="min-h-11" onClick={() => void load()}><RefreshCw className="h-4 w-4" aria-hidden="true" />Refresh</Button>
            </div>
            {failed && <p role="alert" className="px-5 py-4">The list did not load. Check your connection and press Refresh.</p>}
            {!waiting && !failed && <div className="space-y-3 p-5" role="status" aria-label="Loading what waits">{[0, 1, 2].map(n => <Skeleton key={n} className="h-12 w-full" />)}</div>}
            {waiting && open.length === 0 && <EmptyState title="Nothing waits for a decision. Enjoy your day." />}
            <ul className="divide-y divide-pb-border">
                {open.map(({ key, to, icon: Icon, words }) => (
                    <li key={key}>
                        <Link to={to} className="flex min-h-16 items-center gap-4 px-5 py-3 transition-colors hover:bg-pb-raised/40">
                            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-pb-accent/15 text-pb-accent-text"><Icon className="h-5 w-5" aria-hidden="true" /></span>
                            <span className="min-w-0 flex-1"><span className="block text-base font-medium">{words(waiting![key]!.count, waiting!)}</span><span className="block text-pb-muted">{since(waiting![key]!.oldest)}</span></span>
                            <ChevronRight className="h-5 w-5 shrink-0 text-pb-muted" aria-hidden="true" />
                        </Link>
                    </li>
                ))}
            </ul>
            {open.length > 0 && clear.length > 0 && <p className="flex items-center gap-2 border-t border-pb-border px-5 py-3 text-pb-muted"><Check className="h-4 w-4 shrink-0 text-success" aria-hidden="true" />Nothing waits in: {clear.map(pile => pile.clear.toLowerCase()).join(', ')}.</p>}
        </Card>
        <div className="grid gap-5 lg:grid-cols-2">
            {PB_FEATURES.adminMetrics && (
                <Card className="space-y-2">
                    <h2 className="text-lg">The five numbers</h2>
                    {!metrics ? <Skeleton className="h-48 w-full" /> : <ul className="divide-y divide-pb-border">
                        {METRICS.map(metric => {
                            const now = reading(metric, metrics.weeks);
                            return <li key={metric.key} className="flex items-center justify-between gap-3 py-2.5">
                                <span className="min-w-0">{metric.title}<span className="block text-xs text-pb-muted">Goal: {metric.goalText}</span></span>
                                <span className="flex shrink-0 items-center gap-2 font-semibold num">{now ? metric.show(now.value) : '–'}
                                    {now && (now.good ? <Check className="h-4 w-4 text-success" role="img" aria-label="On goal" /> : <TriangleAlert className="h-4 w-4 text-warning" role="img" aria-label="Not on goal" />)}
                                </span>
                            </li>;
                        })}
                    </ul>}
                    <Link to="/admin/metrics" className="inline-flex min-h-11 items-center text-pb-accent-text underline">See every week</Link>
                </Card>
            )}
            <div className="space-y-5">
                {winners && winners.length > 0 && (
                    <Card className="space-y-3">
                        <div className="flex flex-wrap items-center justify-between gap-2"><h2 className="text-lg">Last week’s top five</h2><Button size="sm" variant="secondary" className="min-h-11" onClick={() => void copyWinners()}>Copy for a post</Button></div>
                        <ol className="space-y-2">{winners.map(row => <li key={row.user_id} className="flex items-center gap-3">
                            <span className="w-4 text-right text-pb-muted num">{row.rank}</span><Avatar name={row.display_name} src={row.avatar_url} size={28} /><span className="min-w-0 flex-1 truncate">{row.display_name}</span><span className="text-pb-muted num">{row.points}</span>
                        </li>)}</ol>
                    </Card>
                )}
                <Card className="space-y-3">
                    <h2 className="text-lg">Often used</h2>
                    <ul className="grid gap-2 sm:grid-cols-2">{SHORTCUTS.map(({ to, label, icon: Icon }) => <li key={to}><Link to={to} className="flex min-h-11 items-center gap-3 rounded-xl border border-pb-border px-3 py-2 transition-colors hover:border-primary-400/60"><Icon className="h-4 w-4 shrink-0 text-pb-accent-text" aria-hidden="true" />{label}</Link></li>)}</ul>
                </Card>
            </div>
        </div>
    </>;
}

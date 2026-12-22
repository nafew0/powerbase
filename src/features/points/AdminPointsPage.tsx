import { useCallback, useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { ArrowLeft, Search } from 'lucide-react';
import type { Tables } from '@/types';
import { Avatar, Button, Card, EmptyState, Skeleton, Tabs } from '@/ui';
import { AdminPage } from '../join/shared';
import {
    adjustPoints, answerReport, getHistory, getMember, getReports, HISTORY_PAGE, restoreStreak, searchMembers,
    type Person, type PointReport,
} from './api';
import { easternDate, easternTime, plural, signed } from './format';

export default function AdminPointsPage() {
    return <AdminPage title="Points"><Points /></AdminPage>;
}

function Points() {
    const [params, setParams] = useSearchParams();
    const member = params.get('member');
    const tab = params.get('tab') === 'members' ? 'members' : 'reports';
    const [openReports, setOpenReports] = useState<number>();

    if (member) return <MemberPoints key={member} id={member} />;
    return <>
        <Tabs
            value={tab}
            onChange={value => setParams(value === 'members' ? { tab: value } : {})}
            tabs={[{ value: 'reports', label: 'Reports', count: openReports }, { value: 'members', label: 'Members' }]}
        />
        {tab === 'reports' ? <Reports onCount={setOpenReports} /> : <MemberSearch />}
    </>;
}

function PersonLine({ person, detail }: { person: Person; detail?: string }) {
    return <span className="flex min-w-0 items-center gap-3">
        <Avatar name={person.display_name} src={person.avatar_url} size={40} />
        <span className="min-w-0">
            <span className="block truncate font-semibold text-pb-text">{person.display_name}</span>
            <span className="block truncate text-pb-muted">{detail ?? `@${person.username}`}</span>
        </span>
    </span>;
}

function LoadingCards() {
    return <div className="space-y-3" role="status" aria-label="Loading">
        {[0, 1, 2].map(n => <Skeleton key={n} className="h-24 w-full" rounded="rounded-2xl" />)}
    </div>;
}

function LoadError({ retry }: { retry: () => void }) {
    return <Card className="space-y-3">
        <p role="alert">This did not load. Check your connection and try again.</p>
        <Button variant="secondary" onClick={retry}>Try again</Button>
    </Card>;
}

function Reports({ onCount }: { onCount: (count: number) => void }) {
    const [reports, setReports] = useState<{ open: PointReport[]; answered: PointReport[] }>();
    const [failed, setFailed] = useState(false);
    const [notice, setNotice] = useState('');

    const load = useCallback(async () => {
        setFailed(false);
        try {
            const result = await getReports();
            setReports(result);
            onCount(result.open.length);
        } catch { setFailed(true); }
    }, [onCount]);
    useEffect(() => { void load(); }, [load]);

    if (failed) return <LoadError retry={() => void load()} />;
    if (!reports) return <LoadingCards />;
    return <>
        {notice && <p role="status">{notice}</p>}
        {reports.open.length === 0 && <EmptyState title="No open reports. When a member thinks their points are wrong, it shows here." />}
        {reports.open.map(report => <OpenReport key={report.id} report={report} onAnswered={() => {
            setNotice(`Answer sent to ${report.member.display_name}.`);
            void load();
        }} />)}
        {reports.answered.length > 0 && <section className="space-y-3">
            <h2 className="text-lg font-semibold">Answered</h2>
            {reports.answered.map(report => <Card key={report.id} className="space-y-2 break-words">
                <Link className="inline-block max-w-full hover:underline" to={`?member=${report.user_id}`}>
                    <PersonLine person={report.member} detail={easternTime(report.created_at)} />
                </Link>
                <p>{report.message}</p>
                <p className="border-l-2 border-pb-accent pl-3 text-pb-muted">{report.answer}</p>
            </Card>)}
        </section>}
    </>;
}

function OpenReport({ report, onAnswered }: { report: PointReport; onAnswered: () => void }) {
    const [answer, setAnswer] = useState('');
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState('');

    async function send() {
        setBusy(true);
        setError('');
        try {
            await answerReport(report.id, answer);
            onAnswered();
        } catch (e) { setError((e as Error).message); setBusy(false); }
    }

    return <Card className="space-y-4 break-words">
        <div className="flex flex-wrap items-center justify-between gap-3">
            <PersonLine person={report.member} detail={easternTime(report.created_at)} />
            <Link className="btn-secondary px-3 py-1.5 text-xs" to={`?member=${report.user_id}`}>Check points</Link>
        </div>
        <p className="whitespace-pre-line">{report.message}</p>
        <form className="space-y-2" onSubmit={e => { e.preventDefault(); void send(); }}>
            <textarea className="input min-h-20 w-full" value={answer} onChange={e => setAnswer(e.target.value)} maxLength={1000}
                aria-label={`Answer to ${report.member.display_name}`} placeholder="Your answer goes to the member’s notifications" />
            {error && <p role="alert" className="text-danger">{error}</p>}
            <Button type="submit" disabled={busy || answer.trim().length < 3}>{busy ? 'Sending…' : 'Send answer'}</Button>
        </form>
    </Card>;
}

function MemberSearch() {
    const [term, setTerm] = useState('');
    const [found, setFound] = useState<Person[]>();
    const [failed, setFailed] = useState(false);

    useEffect(() => {
        const text = term.trim();
        setFailed(false);
        if (text.length < 2) { setFound(undefined); return; }
        let current = true;
        const timer = window.setTimeout(() => {
            searchMembers(text).then(people => { if (current) setFound(people); }).catch(() => { if (current) setFailed(true); });
        }, 250);
        return () => { current = false; window.clearTimeout(timer); };
    }, [term]);

    return <>
        <label className="relative block max-w-md">
            <span className="sr-only">Find a member</span>
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-pb-muted" aria-hidden="true" />
            <input type="search" className="input w-full pl-9" value={term} onChange={e => setTerm(e.target.value)} placeholder="Name or username" />
        </label>
        {failed && <p role="alert">The search did not work. Try again.</p>}
        {!found && !failed && <p className="text-pb-muted">Find a member to see their history, change points or restore a streak.</p>}
        {found?.length === 0 && <p role="status">No member matches “{term.trim()}”.</p>}
        {found && found.length > 0 && <Card padded={false}>
            <ul className="divide-y divide-pb-border">
                {found.map(person => <li key={person.id}>
                    <Link className="block px-5 py-3 transition-colors hover:bg-pb-raised" to={`?tab=members&member=${person.id}`}><PersonLine person={person} /></Link>
                </li>)}
            </ul>
        </Card>}
    </>;
}

type Member = Awaited<ReturnType<typeof getMember>>;

function MemberPoints({ id }: { id: string }) {
    const [params] = useSearchParams();
    const [member, setMember] = useState<Member>();
    const [history, setHistory] = useState<Tables<'point_activities'>[]>([]);
    const [more, setMore] = useState(false);
    const [failed, setFailed] = useState(false);
    const [notice, setNotice] = useState('');

    const load = useCallback(async () => {
        setFailed(false);
        try {
            const [details, rows] = await Promise.all([getMember(id), getHistory(id)]);
            setMember(details);
            setHistory(rows);
            setMore(rows.length === HISTORY_PAGE);
        } catch { setFailed(true); }
    }, [id]);
    useEffect(() => { void load(); }, [load]);

    async function loadMore() {
        try {
            const rows = await getHistory(id, history.length);
            setHistory(list => [...list, ...rows]);
            setMore(rows.length === HISTORY_PAGE);
        } catch { setNotice('Older entries did not load. Try again.'); }
    }

    async function saved(message: string) {
        setNotice(message);
        await load();
    }

    const back = <Link className="inline-flex items-center gap-2 text-pb-muted hover:text-pb-text" to={params.get('tab') === 'members' ? '?tab=members' : '.'}>
        <ArrowLeft className="h-4 w-4" aria-hidden="true" /> Back
    </Link>;
    if (failed) return <>{back}<LoadError retry={() => void load()} /></>;
    if (!member) return <>{back}<LoadingCards /></>;
    const { person, totals, log } = member;
    const figures: Array<[string, string]> = [
        ['All time', totals.total.toLocaleString('en-US')],
        ['This week', totals.this_week.toLocaleString('en-US')],
        ['Streak', plural(totals.current_streak, 'day')],
        ['Longest', plural(totals.longest_streak, 'day')],
    ];

    return <>
        {back}
        <Card className="space-y-4">
            <PersonLine person={person} />
            <dl className="grid grid-cols-2 gap-4 sm:grid-cols-4">
                {figures.map(([label, value]) => <div key={label}>
                    <dt className="text-pb-muted">{label}</dt>
                    <dd className="num text-xl font-semibold">{value}</dd>
                </div>)}
            </dl>
        </Card>
        {notice && <p role="status">{notice}</p>}
        <div className="grid gap-5 lg:grid-cols-2">
            <AdjustForm id={id} onSaved={points => void saved(`${signed(points)} saved for ${person.display_name}.`)} />
            <RestoreForm id={id} onSaved={streak => void saved(`Streak restored to ${plural(streak, 'day')}.`)} />
        </div>
        <section className="space-y-3">
            <h2 className="text-lg font-semibold">History</h2>
            <p className="text-pb-muted">Times are Eastern Time, the zone the days are counted in.</p>
            {history.length === 0 ? <p>No points yet.</p> : <Card padded={false}>
                <ul className="divide-y divide-pb-border">
                    {history.map(row => <li key={row.id} className="flex flex-wrap items-baseline gap-x-4 px-5 py-3 sm:flex-nowrap">
                        <span className="num w-8 shrink-0 text-right font-semibold">{signed(row.points)}</span>
                        <span className="min-w-0 flex-1 break-words">{row.description}</span>
                        <span className="basis-full pl-12 text-pb-muted sm:basis-auto sm:shrink-0 sm:pl-0">{row.created_at && easternTime(row.created_at)}</span>
                    </li>)}
                </ul>
            </Card>}
            {more && <Button variant="secondary" onClick={() => void loadMore()}>Show older</Button>}
        </section>
        {log.length > 0 && <section className="space-y-3">
            <h2 className="text-lg font-semibold">Changes by admins</h2>
            <Card padded={false}>
                <ul className="divide-y divide-pb-border">
                    {log.map(row => <li key={row.id} className="space-y-1 break-words px-5 py-3">
                        <p>{row.detail}: {row.reason}</p>
                        <p className="text-pb-muted">{row.admin?.display_name ?? 'A former admin'} · {easternDate(row.created_at)}</p>
                    </li>)}
                </ul>
            </Card>
        </section>}
    </>;
}

function AdjustForm({ id, onSaved }: { id: string; onSaved: (points: number) => void }) {
    const [points, setPoints] = useState('');
    const [reason, setReason] = useState('');
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState('');
    const value = Number(points);
    const valid = Number.isInteger(value) && value !== 0 && Math.abs(value) <= 1000 && reason.trim().length >= 3;

    async function save() {
        setBusy(true);
        setError('');
        try {
            await adjustPoints(id, value, reason);
            setPoints('');
            setReason('');
            onSaved(value);
        } catch (e) { setError((e as Error).message); }
        finally { setBusy(false); }
    }

    return <Card>
        <form className="space-y-3" onSubmit={e => { e.preventDefault(); if (valid) void save(); }}>
            <h2 className="text-lg font-semibold">Change points</h2>
            <p className="text-pb-muted">Counts in this week. The member sees the reason in their history.</p>
            <div className="flex flex-wrap gap-2">
                <input type="number" className="input w-28" value={points} onChange={e => setPoints(e.target.value)} min={-1000} max={1000} step={1}
                    aria-label="Points to add or take away" placeholder="+5 or -5" />
                <input className="input min-w-0 flex-1 basis-48" value={reason} onChange={e => setReason(e.target.value)} maxLength={200}
                    aria-label="Reason for the change" placeholder="Reason" />
            </div>
            {error && <p role="alert" className="text-danger">{error}</p>}
            <Button type="submit" disabled={busy || !valid}>{busy ? 'Saving…' : 'Save change'}</Button>
        </form>
    </Card>;
}

function RestoreForm({ id, onSaved }: { id: string; onSaved: (streak: number) => void }) {
    const [reason, setReason] = useState('');
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState('');

    async function save() {
        setBusy(true);
        setError('');
        try {
            const streak = await restoreStreak(id, reason);
            setReason('');
            onSaved(streak);
        } catch (e) { setError((e as Error).message); }
        finally { setBusy(false); }
    }

    return <Card>
        <form className="space-y-3" onSubmit={e => { e.preventDefault(); void save(); }}>
            <h2 className="text-lg font-semibold">Restore the streak</h2>
            <p className="text-pb-muted">Excuses the last missed days, up to 7, so the streak runs on from where it broke. Bonus points for posts since then are not added.</p>
            <input className="input w-full" value={reason} onChange={e => setReason(e.target.value)} maxLength={200}
                aria-label="Reason for the restore" placeholder="Reason, for example: the app was down" />
            {error && <p role="alert" className="text-danger">{error}</p>}
            <Button type="submit" variant="secondary" disabled={busy || reason.trim().length < 3}>{busy ? 'Restoring…' : 'Restore streak'}</Button>
        </form>
    </Card>;
}

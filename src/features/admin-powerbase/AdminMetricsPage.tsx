import { useCallback, useEffect, useState } from 'react';
import { Check, CircleDashed, TriangleAlert } from 'lucide-react';
import { Link } from 'react-router-dom';
import { Button, Card, Skeleton, Tabs } from '@/ui';
import { AdminPage } from '../join/shared';
import { METRICS, getMetrics, getSources, reading, weekName, type Metric, type Metrics, type Sources } from './metrics';
import { WeekBars } from './WeekBars';

/** The five numbers of document 17, week by week, and where members come from. */
export default function AdminMetricsPage() {
    return <AdminPage title="Weekly metrics"><Numbers /></AdminPage>;
}

function Numbers() {
    const [data, setData] = useState<{ metrics: Metrics; sources: Sources }>();
    const [failed, setFailed] = useState(false);
    const load = useCallback(async () => {
        setFailed(false);
        try {
            const [metrics, sources] = await Promise.all([getMetrics(), getSources()]);
            setData({ metrics, sources });
        } catch { setFailed(true); }
    }, []);
    useEffect(() => { void load(); }, [load]);

    if (failed) return <Card className="space-y-3">
        <p role="alert">The numbers did not load. Check your connection and try again.</p>
        <Button variant="secondary" onClick={() => void load()}>Try again</Button>
    </Card>;
    if (!data) return <div className="grid gap-4 lg:grid-cols-2" role="status" aria-label="Loading the numbers">{[0, 1, 2, 3, 4].map(n => <Skeleton key={n} className="h-80 w-full" rounded="rounded-2xl" />)}</div>;

    return <>
        <p className="max-w-2xl text-pb-muted">Five numbers that show if PowerBase works. A week starts on Monday at midnight Eastern Time. The goals are for the first 90 days. Four weeks in a row near all of them, and it is time for the next version.</p>
        <div className="grid gap-4 lg:grid-cols-2">
            {METRICS.map(metric => <MetricCard key={metric.key} metric={metric} data={data.metrics} />)}
            <SourcesCard sources={data.sources} />
        </div>
        <details className="rounded-2xl border border-pb-border bg-pb-surface">
            <summary className="min-h-11 cursor-pointer px-5 py-3 font-medium">How these numbers are counted</summary>
            <ul className="list-disc space-y-2 px-5 pb-5 pl-9 text-pb-muted">
                <li>A request belongs to the week it was sent. It counts in the first number when it is 48 hours old, and in the second when it is 3 days old.</li>
                <li>A new member belongs to the week in which day 14 after their approval falls. PowerBase stores one mark per member and day when the app is open, and nothing about what they looked at{data.metrics.visits_since && `. It started on ${weekName(data.metrics.visits_since)}`}.</li>
                <li>Admin time stores minutes per admin and day{data.metrics.admin_since && ` since ${weekName(data.metrics.admin_since)}`}. This page only shows them added up. A minute counts when an admin page is on screen and someone clicked, typed or scrolled in the last two minutes.</li>
                <li>A deleted account takes its requests and its application with it, so older weeks can change a little.</li>
            </ul>
        </details>
    </>;
}

function MetricCard({ metric, data }: { metric: Metric; data: Metrics }) {
    const now = reading(metric, data.weeks);
    const bars = data.weeks.map(week => {
        const value = metric.value(week);
        return { label: weekName(week.week), value, running: week.running, text: value === null ? 'Nothing to count' : metric.show(value) === metric.counts(week) || metric.key === 'members' ? metric.counts(week) : `${metric.show(value)}, ${metric.counts(week)}` };
    });
    return (
        <Card className="flex min-w-0 flex-col gap-4">
            <div>
                <h2 className="font-sans text-base font-semibold">{metric.title}</h2>
                <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1">
                    <p className="text-3xl font-semibold">{now ? metric.show(now.value) : '–'}</p>
                    <p className="text-pb-muted">
                        <span className="block">Goal: {metric.goalText}</span>
                        <span className="flex items-center gap-1.5">
                            {!now ? <><CircleDashed className="h-4 w-4" aria-hidden="true" />No number yet</>
                                : now.good ? <><Check className="h-4 w-4 text-success" aria-hidden="true" />On goal</>
                                    : <><TriangleAlert className="h-4 w-4 text-warning" aria-hidden="true" />{metric.lowerIsBetter ? 'Above the limit' : 'Below the goal'}</>}
                        </span>
                    </p>
                </div>
                <p className="mt-3">{now ? <>{now.latest ? 'Last week: ' : `Week of ${weekName(now.week.week)}: `}{metric.sentence(now.week)}</> : metric.nothing}
                    {now && now.countedWeeks > 1 && ` On goal in ${now.goodWeeks} of the last ${now.countedWeeks} weeks we could count.`}</p>
            </div>
            <WeekBars bars={bars} goal={metric.goal} goalText={metric.goalText} name={metric.title} />
            <p className="text-xs text-pb-muted">{metric.advice}</p>
            <details className="-mt-2 text-xs">
                <summary className="flex min-h-11 cursor-pointer items-center font-medium text-pb-accent-text">Show as a table</summary>
                <table className="w-full text-left">
                    <thead><tr className="border-b border-pb-border text-pb-muted"><th className="py-1.5 font-medium">Week of</th><th className="py-1.5 text-right font-medium">Result</th></tr></thead>
                    <tbody className="num">{[...bars].reverse().map(bar => <tr key={bar.label} className="border-b border-pb-border last:border-0"><th scope="row" className="py-1.5 font-normal">{bar.label}{bar.running && ' (so far)'}</th><td className="py-1.5 text-right">{bar.text}</td></tr>)}
                        <tr><th scope="row" className="py-1.5 font-normal text-pb-muted">Goal</th><td className="py-1.5 text-right text-pb-muted">{metric.goalText}</td></tr></tbody>
                </table>
            </details>
        </Card>
    );
}

function SourcesCard({ sources }: { sources: Sources }) {
    const [span, setSpan] = useState<'all' | 'recent'>('all');
    const recent = span === 'recent';
    const head = 'py-2 pl-3 text-right font-medium', cell = 'py-2 pl-3 text-right';
    return (
        <Card className="min-w-0 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
                <h2 className="font-sans text-base font-semibold">Where members come from</h2>
                <Tabs value={span} onChange={setSpan} tabs={[{ value: 'all', label: 'All time' }, { value: 'recent', label: 'Last 8 weeks' }]} />
            </div>
            <div className="space-y-4">
                <div className="min-w-0">
                    <table className="w-full text-left">
                        <thead><tr className="border-b border-pb-border text-pb-muted"><th className="py-2 font-medium">QR code</th><th className={head}>Applied</th><th className={head}>Approved</th></tr></thead>
                        <tbody className="num">{sources.sources.map(source => <tr key={source.code ?? 'none'} className="border-b border-pb-border last:border-0">
                            <th scope="row" className="break-words py-2 font-normal">{source.label}{!recent && source.waiting > 0 && <span className="block text-xs text-pb-muted">{source.waiting} waiting</span>}</th>
                            <td className={cell}>{recent ? source.applied_recent : source.applied}</td><td className={cell}>{recent ? source.approved_recent : source.approved}</td>
                        </tr>)}</tbody>
                    </table>
                    <Link to="/admin/qr" className="mt-2 inline-flex min-h-11 items-center text-pb-accent-text underline">Make a QR code</Link>
                </div>
                <div className="min-w-0">
                    <table className="w-full text-left">
                        <thead><tr className="border-b border-pb-border text-pb-muted"><th className="py-2 font-medium">Invited by</th><th className={head}>Sent</th><th className={head}>Joined</th></tr></thead>
                        <tbody className="num">{sources.invites.length === 0 ? <tr><td colSpan={3} className="py-3 text-pb-muted">No invitations yet.</td></tr> : sources.invites.map(invite => <tr key={invite.label} className="border-b border-pb-border last:border-0">
                            <th scope="row" className="break-words py-2 font-normal">{invite.label}{!recent && invite.waiting > 0 && <span className="block text-xs text-pb-muted">{invite.waiting} still open</span>}</th>
                            <td className={cell}>{recent ? invite.sent_recent : invite.sent}</td><td className={cell}>{recent ? invite.joined_recent : invite.joined}</td>
                        </tr>)}</tbody>
                    </table>
                    <Link to="/admin/invites" className="mt-2 inline-flex min-h-11 items-center text-pb-accent-text underline">Invite someone</Link>
                </div>
            </div>
        </Card>
    );
}

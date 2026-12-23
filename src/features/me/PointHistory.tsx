import { useCallback, useEffect, useRef, useState } from 'react';
import { Flame, HeartHandshake, MessageCircle, PenLine, RotateCcw, Sparkles, Star, Undo2, type LucideIcon } from 'lucide-react';
import { getHistory } from '@/features/points/api';
import { easternTime, signed } from '@/features/points/format';
import { Button, Card, Skeleton } from '@/ui';
import { byDay, historyLine, mergeRows, type Activity, type LineKind } from './history';

const ICON: Record<LineKind, LucideIcon> = {
    post: PenLine, comment: MessageCircle, streak: Flame, bonus: Sparkles, team: HeartHandshake, back: Undo2, restored: RotateCcw, other: Star,
};

const PAGE = 12;

/** Every point, with its reason. New rows appear by themselves when `version` changes. */
export function PointHistory({ userId, version, onReport }: { userId: string; version: unknown; /** Leave it out where the button makes no sense. */ onReport?: () => void }) {
    const [rows, setRows] = useState<Activity[] | null>(null);
    const [more, setMore] = useState(false);
    const [state, setState] = useState<'idle' | 'loading' | 'failed'>('idle');
    const loaded = useRef(false);

    const refresh = useCallback(async () => {
        try {
            const first = await getHistory(userId, 0, PAGE);
            setRows(shown => mergeRows(shown ?? [], first));
            if (!loaded.current) setMore(first.length === PAGE);
            loaded.current = true;
            setState('idle');
        } catch {
            if (!loaded.current) setState('failed');
        }
    }, [userId]);
    useEffect(() => { void refresh(); }, [refresh, version]);

    const earlier = async () => {
        setState('loading');
        try {
            const next = await getHistory(userId, rows?.length ?? 0, PAGE);
            setRows(shown => [...(shown ?? []), ...next.filter(row => !shown?.some(old => old.id === row.id))]);
            setMore(next.length === PAGE);
            setState('idle');
        } catch {
            setState('failed');
        }
    };

    return (
        <Card className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-lg text-pb-text">Point history</h2>
                {onReport && <Button variant="ghost" size="sm" className="min-h-11" onClick={onReport}>Points look wrong?</Button>}
            </div>
            {!rows && state !== 'failed' && <div className="space-y-3">{[1, 2, 3, 4, 5].map(n => <Skeleton key={n} className="h-10 w-full" />)}</div>}
            {rows?.length === 0 && <p className="text-sm text-pb-muted">Nothing here yet. A post earns 5 points, a comment 3.</p>}
            {rows && byDay(rows).map(day => (
                <section key={day.day} aria-label={day.label}>
                    <div className="flex items-baseline justify-between border-b border-pb-border pb-1">
                        <h3 className="eyebrow">{day.label}</h3>
                        <span className="text-xs text-pb-muted num">{signed(day.total)}</span>
                    </div>
                    <ul>
                        {day.rows.map(row => {
                            const { title, note, kind } = historyLine(row);
                            const Icon = ICON[kind];
                            const up = row.points > 0;
                            return (
                                <li key={row.id} className="flex items-center gap-3 py-2">
                                    <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-pb-raised ${up ? 'text-pb-accent-text' : 'text-pb-muted'}`}><Icon className="h-4 w-4" aria-hidden="true" /></span>
                                    <span className="min-w-0 flex-1">
                                        <span className="block break-words text-sm text-pb-text">{title}</span>
                                        <span className="block break-words text-xs text-pb-muted">
                                            {note && `${note} · `}{easternTime(row.created_at ?? '').split(', ').pop()}
                                        </span>
                                    </span>
                                    <span className={`shrink-0 font-semibold num ${up ? 'text-pb-accent-text' : 'text-pb-muted'}`}>{signed(row.points)}</span>
                                </li>
                            );
                        })}
                    </ul>
                </section>
            ))}
            {state === 'failed' && <p role="alert" className="flex items-center justify-between gap-3 text-sm text-pb-muted">Your history could not load.<Button variant="secondary" size="sm" onClick={() => void (rows ? earlier() : refresh())}>Try again</Button></p>}
            {more && state !== 'failed' && <Button variant="secondary" block className="min-h-11" disabled={state === 'loading'} onClick={() => void earlier()}>{state === 'loading' ? 'Loading…' : 'Show earlier'}</Button>}
            {rows && rows.length > 0 && <p className="text-xs text-pb-muted">Times are New York time. That is the day points are counted by.</p>}
        </Card>
    );
}

export default PointHistory;

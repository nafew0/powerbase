import { useEffect, useState } from 'react';
import { ACHIEVEMENT_COPY, weekLabel } from '@/game/copy';
import type { AchievementKey } from '@/game/contract';
import { easternDate } from '@/features/points/format';
import { supabase } from '@/services/supabase';
import type { Tables } from '@/types';
import { Badge, Button, Card, Skeleton } from '@/ui';
import { shelf } from './badges';

/** Badges the member earned, then the ones that are next. */
export function BadgesCard({ userId, version, inWeekOne }: { userId: string; version: unknown; inWeekOne: boolean }) {
    const [rows, setRows] = useState<Tables<'achievements'>[] | null>(null);
    const [failed, setFailed] = useState(false);
    const [again, setAgain] = useState(0);
    useEffect(() => {
        let active = true;
        void supabase.from('achievements').select('*').eq('user_id', userId).order('created_at', { ascending: false }).limit(500)
            .then(({ data, error }) => {
                if (!active) return;
                setFailed(Boolean(error));
                if (data) setRows(data);
            });
        return () => { active = false; };
    }, [userId, version, again]);

    const items = rows && shelf(rows, inWeekOne);
    return (
        <Card className="space-y-4">
            <h2 className="text-lg text-pb-text">Badges</h2>
            {failed && !rows ? (
                <p className="flex items-center justify-between gap-3 text-sm text-pb-muted">Your badges could not load.<Button variant="secondary" size="sm" onClick={() => setAgain(n => n + 1)}>Try again</Button></p>
            ) : !items ? (
                <div className="grid grid-cols-3 gap-3">{[1, 2, 3].map(n => <Skeleton key={n} className="h-24 w-full" rounded="rounded-2xl" />)}</div>
            ) : (
                <ul className="grid grid-cols-3 gap-x-2 gap-y-5">
                    {items.map(({ key, count, latest }) => {
                        const copy = ACHIEVEMENT_COPY[key as AchievementKey];
                        return (
                            <li key={key} className="flex flex-col items-center text-center" title={latest ? copy.detail : undefined}>
                                <span className="relative">
                                    <Badge kind={copy.badge} size={52} locked={!latest} title={copy.title} />
                                    {count > 1 && <span className="absolute -right-2 -top-1 rounded-full bg-pb-accent px-1.5 text-xs font-semibold text-pb-on-accent num">×{count}</span>}
                                </span>
                                <span className={`mt-2 text-xs font-medium ${latest ? 'text-pb-text' : 'text-pb-muted'}`}>{copy.title}</span>
                                <span className="text-xs text-pb-muted">{!latest ? 'Next' : latest.period_start ? weekLabel(latest.period_start) : easternDate(latest.created_at)}</span>
                            </li>
                        );
                    })}
                </ul>
            )}
        </Card>
    );
}

export default BadgesCard;

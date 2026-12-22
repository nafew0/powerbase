import { useCallback, useEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
import { Coin } from '@/ui/Coin';
import { StatCounter } from '@/ui/StatCounter';
import { StreakFlame } from '@/ui/StreakFlame';
import { isMotionReduced } from '@/ui/motionPreference';
import { useGame, useRewardContext } from './RewardProvider';

/**
 * Top-bar points and streak (docs/DESIGN.md §5–6). The coin is where flying
 * coins land; the number rolls up and the pill pulses each time they do. The
 * numbers come from my_points() and follow deletions and adjustments live.
 */
export function PointsPill({ compact = false }: { compact?: boolean }) {
    const { registerPointsTarget } = useRewardContext();
    const { game, total, pointsBump, streakFlare } = useGame();
    const pill = useRef<HTMLSpanElement | null>(null);
    const lastBump = useRef(pointsBump);
    const target = useCallback((element: HTMLSpanElement | null) => {
        pill.current = element;
        registerPointsTarget(element);
    }, [registerPointsTarget]);

    useEffect(() => {
        if (pointsBump === lastBump.current) return;
        lastBump.current = pointsBump;
        if (!isMotionReduced()) pill.current?.animate?.({ transform: ['scale(1)', 'scale(1.28)', 'scale(1)'] }, { duration: 500, easing: 'ease-out' });
    }, [pointsBump]);

    const streak = game?.streak.current ?? 0;
    const lit = game?.streak.posted_today ?? false;

    return (
        <Link
            to="/me"
            className="group flex items-center gap-2 rounded-full border border-pb-border bg-pb-surface/70 py-1 pl-1 pr-3 transition-colors hover:border-primary-400/70"
        >
            <span className="sr-only">{game ? `${total} points, ${streak} day streak` : 'Your points and day streak'}</span>
            <span aria-hidden="true" ref={target} className={`flex items-center gap-1.5 rounded-full bg-pb-raised px-2 py-0.5 transition-opacity duration-300 ${game ? '' : 'opacity-60'}`}>
                <Coin size={18} />
                {game ? <StatCounter value={total} className="text-sm font-semibold text-pb-accent-text" /> : <span className="w-6 text-sm">&nbsp;</span>}
            </span>
            {!compact && (
                <span aria-hidden="true" className="flex items-center gap-1 text-sm font-semibold text-pb-text" title={streak && !lit ? 'Post today to keep your streak' : undefined}>
                    <StreakFlame days={streak} inactive={!lit} size={18} flare={streakFlare > 0} flareKey={streakFlare} />
                    {game ? <StatCounter value={streak} /> : <span className="w-2">&nbsp;</span>}
                </span>
            )}
        </Link>
    );
}

export default PointsPill;

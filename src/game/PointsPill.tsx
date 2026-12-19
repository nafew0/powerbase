import { useCallback } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import { Link } from 'react-router-dom';
import { Coin } from '@/ui/Coin';
import { StatCounter } from '@/ui/StatCounter';
import { StreakFlame } from '@/ui/StreakFlame';
import { useAuth } from '@/contexts/AuthContext';
import { useRewardContext } from './RewardProvider';
import { usePointsSummary } from './useRewards';

/**
 * Top-bar points and streak (docs/DESIGN.md §5–6). The coin is where flying
 * coins land; the number rolls up and the pill pulses each time they do.
 */
export function PointsPill({ compact = false }: { compact?: boolean }) {
    const { user } = useAuth();
    const { registerPointsTarget, pointsGained, pointsBump, streakFlare } = useRewardContext();
    const { total, streak } = usePointsSummary(user?.id);
    const reduceMotion = useReducedMotion();
    const target = useCallback((element: HTMLSpanElement | null) => registerPointsTarget(element), [registerPointsTarget]);
    const points = (total ?? 0) + pointsGained;

    return (
        <Link
            to="/me"
            className="group flex items-center gap-2 rounded-full border border-pb-border bg-pb-surface/70 py-1 pl-1 pr-3 transition-colors hover:border-primary-400/70"
            aria-label={`${points} points, ${streak} day streak`}
        >
            <motion.span
                key={pointsBump}
                ref={target}
                className="flex items-center gap-1.5 rounded-full bg-pb-raised px-2 py-0.5"
                initial={pointsBump && !reduceMotion ? { scale: 1.25 } : false}
                animate={{ scale: 1 }}
                transition={{ type: 'spring', stiffness: 500, damping: 15 }}
            >
                <Coin size={18} />
                <StatCounter value={points} className="text-sm font-semibold text-pb-accent-text" />
            </motion.span>
            {!compact && (
                <span className="flex items-center gap-1 text-sm font-semibold text-pb-text">
                    <StreakFlame days={streak} inactive={streak === 0} size={18} flare={streakFlare > 0} flareKey={streakFlare} />
                    <span className="num">{streak}</span>
                </span>
            )}
        </Link>
    );
}

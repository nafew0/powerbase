import { useId } from 'react';
import { motion } from 'motion/react';
import { HONEST, SPRING_REWARD } from './tokens';
import { useLessMotion } from './motionPreference';

interface StreakFlameProps {
    /** Current streak in days; the flame grows with it. */
    days: number;
    size?: number;
    /** Grey when today's post is still missing or the streak is broken. */
    inactive?: boolean;
    /** Play the flare once (set true, or change `flareKey`). */
    flare?: boolean;
    flareKey?: number;
    className?: string;
}

/** Streak flame (docs/DESIGN.md §6): amber core, gold edge, flicker grows with the streak. */
export function StreakFlame({ days, size = 22, inactive = false, flare = false, flareKey = 0, className = '' }: StreakFlameProps) {
    const id = useId().replace(/:/g, '');
    const reduceMotion = useLessMotion();
    const grow = 1 + Math.min(Math.max(days, 0), 30) / 75;
    const outer = inactive ? HONEST.silverMid : HONEST.gold;
    const core = inactive ? HONEST.silverShadow : HONEST.amber;

    return (
        <motion.span
            key={flareKey}
            className={`relative inline-flex items-center justify-center ${className}`}
            style={{ width: size, height: size }}
            initial={flare && !reduceMotion ? { scale: 0.6 } : false}
            animate={flare && !reduceMotion ? { scale: [0.6, 1.45, grow] } : { scale: grow }}
            transition={flare ? { ...SPRING_REWARD, duration: 0.8 } : { duration: 0.3 }}
            aria-hidden="true"
        >
            {!inactive && (
                <span
                    className="absolute inset-0 rounded-full blur-md"
                    style={{ background: `radial-gradient(circle, ${HONEST.amber}55, transparent 70%)` }}
                />
            )}
            <svg viewBox="0 0 24 24" width={size} height={size} className={inactive ? '' : 'animate-flicker'} style={{ transformOrigin: '50% 90%' }}>
                <defs>
                    <linearGradient id={`${id}-flame`} x1="0" y1="1" x2="0" y2="0">
                        <stop offset="0" stopColor={core} />
                        <stop offset="0.65" stopColor={outer} />
                        <stop offset="1" stopColor={inactive ? HONEST.silver : HONEST.goldPale} />
                    </linearGradient>
                </defs>
                <path d="M12 1.5 C15 6.5 20 9 20 15 A8 8 0 0 1 4 15 C4 10.5 7.2 8.3 8 4.5 C10 7.5 11 9 12 9.8 C12.8 7.4 12.9 4.4 12 1.5 Z" fill={`url(#${id}-flame)`} />
                <path d="M12 12 C13.6 14 15 15.2 15 17.2 A3 3 0 0 1 9 17.2 C9 15.4 10.6 14.2 12 12 Z" fill={inactive ? HONEST.silver : HONEST.goldPale} fillOpacity="0.85" />
            </svg>
        </motion.span>
    );
}

export default StreakFlame;

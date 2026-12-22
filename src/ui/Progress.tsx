import { useEffect, useRef } from 'react';
import { motion } from 'motion/react';
import { EASE } from './tokens';
import { fireConfetti } from '@/game/confetti';
import { useLessMotion } from './motionPreference';

interface ProgressProps {
    /** 0 to 1 */
    value: number;
    label?: string;
    /** Small burst when it reaches 100% (docs/DESIGN.md §6). */
    celebrateAtFull?: boolean;
    className?: string;
}

function useFullBurst(value: number, enabled: boolean, ref: React.RefObject<Element | null>) {
    const was = useRef(value);
    useEffect(() => {
        if (enabled && was.current < 1 && value >= 1 && ref.current) {
            const rect = ref.current.getBoundingClientRect();
            fireConfetti('light', { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 });
        }
        was.current = value;
    }, [value, enabled, ref]);
}

/** Gold bar on a void track; animates from the old value to the new one. */
export function ProgressBar({ value, label, celebrateAtFull = false, className = '' }: ProgressProps) {
    const reduceMotion = useLessMotion();
    const ref = useRef<HTMLDivElement>(null);
    const clamped = Math.min(1, Math.max(0, value));
    useFullBurst(clamped, celebrateAtFull, ref);
    return (
        <div ref={ref} className={className}>
            <div
                className="relative h-2.5 overflow-hidden rounded-full bg-pb-raised"
                role="progressbar"
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={Math.round(clamped * 100)}
                aria-label={label}
            >
                <motion.div
                    className="absolute inset-y-0 left-0 rounded-full bg-gradient-to-r from-honest-gold-metal-2 via-honest-gold to-primary-200"
                    initial={false}
                    animate={{ width: `${clamped * 100}%` }}
                    transition={reduceMotion ? { duration: 0 } : { duration: 0.9, ease: EASE.out }}
                />
            </div>
        </div>
    );
}

interface RingProps extends ProgressProps {
    size?: number;
    stroke?: number;
    children?: React.ReactNode;
}

/** Circular progress (week-one target, unlock progress). */
export function ProgressRing({ value, label, celebrateAtFull = false, size = 96, stroke = 8, children, className = '' }: RingProps) {
    const reduceMotion = useLessMotion();
    const ref = useRef<HTMLDivElement>(null);
    const clamped = Math.min(1, Math.max(0, value));
    useFullBurst(clamped, celebrateAtFull, ref);
    const radius = (size - stroke) / 2;
    const circumference = 2 * Math.PI * radius;
    return (
        <div
            ref={ref}
            className={`relative inline-flex items-center justify-center ${className}`}
            style={{ width: size, height: size }}
            role="progressbar"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={Math.round(clamped * 100)}
            aria-label={label}
        >
            <svg width={size} height={size} className="-rotate-90">
                <circle cx={size / 2} cy={size / 2} r={radius} fill="none" strokeWidth={stroke} className="stroke-pb-raised" />
                <motion.circle
                    cx={size / 2}
                    cy={size / 2}
                    r={radius}
                    fill="none"
                    strokeWidth={stroke}
                    strokeLinecap="round"
                    className="stroke-pb-accent"
                    strokeDasharray={circumference}
                    initial={false}
                    animate={{ strokeDashoffset: circumference * (1 - clamped) }}
                    transition={reduceMotion ? { duration: 0 } : { duration: 1, ease: EASE.out }}
                />
            </svg>
            <span className="absolute inset-0 flex flex-col items-center justify-center text-center">{children}</span>
        </div>
    );
}

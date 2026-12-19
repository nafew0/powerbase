import { motion, useReducedMotion } from 'motion/react';
import { EASE } from './tokens';

const DIGITS = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9];

function Digit({ digit, instant, metal }: { digit: number; instant: boolean; metal: boolean }) {
    return (
        <span className="relative inline-block h-[1em] overflow-hidden leading-none" style={{ width: '0.62em' }}>
            <motion.span
                className="absolute left-0 top-0 flex w-full flex-col items-center"
                initial={false}
                animate={{ y: `${-digit}em` }}
                transition={instant ? { duration: 0 } : { duration: 0.6, ease: EASE.out }}
            >
                {DIGITS.map(n => (
                    <span key={n} className={`block h-[1em] leading-none ${metal ? 'text-gold-metal' : ''}`}>{n}</span>
                ))}
            </motion.span>
        </span>
    );
}

interface StatCounterProps {
    value: number;
    className?: string;
    /** Gold-metal digits for big numbers (the gradient must sit on each digit). */
    metal?: boolean;
}

/** Rolling digits (docs/DESIGN.md §6): each digit slides to its new value. */
export function StatCounter({ value, className = '', metal = false }: StatCounterProps) {
    const reduceMotion = useReducedMotion();
    const safe = Math.max(0, Math.round(value));
    const digits = String(safe).split('');
    return (
        <span className={`inline-flex items-center num ${className}`} role="text" aria-label={String(safe)}>
            {digits.map((d, i) => (
                <Digit key={digits.length - i} digit={Number(d)} instant={Boolean(reduceMotion)} metal={metal} />
            ))}
        </span>
    );
}

export default StatCounter;

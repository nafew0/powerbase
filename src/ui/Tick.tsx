import { motion } from 'motion/react';
import { useLessMotion } from './motionPreference';
import { EASE } from './tokens';

/** A tick in a gold ring. With `draw` it draws itself (a step that was just done). */
export function Tick({ size = 24, draw = false, delay = 0 }: { size?: number; draw?: boolean; delay?: number }) {
    const lessMotion = useLessMotion();
    const from = draw && !lessMotion;
    return (
        <svg viewBox="0 0 24 24" width={size} height={size} fill="none" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className="shrink-0">
            <motion.circle
                cx="12" cy="12" r="10" strokeWidth="2" className="stroke-pb-accent"
                initial={from ? { pathLength: 0 } : false} animate={{ pathLength: 1 }} transition={{ duration: 0.5, delay, ease: EASE.out }}
            />
            <motion.path
                d="M7.5 12.5 l3 3 l6 -6.5" strokeWidth="2.5" className="stroke-success"
                initial={from ? { pathLength: 0, opacity: 0 } : false} animate={{ pathLength: 1, opacity: 1 }}
                transition={{ duration: 0.35, delay: delay + 0.3, ease: EASE.out }}
            />
        </svg>
    );
}

export default Tick;

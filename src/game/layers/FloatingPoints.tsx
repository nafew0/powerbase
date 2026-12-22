import { motion } from 'motion/react';
import { useLessMotion } from '@/ui/motionPreference';
import { EASE } from '@/ui/tokens';
import type { ScreenPoint } from '../types';

export interface Floater {
    id: number;
    at: ScreenPoint;
    text: string;
}

/** "+3" rising from where the points were earned (tier 1). Without motion it only fades. */
export function FloatingPoints({ floater, onDone }: { floater: Floater; onDone: (id: number) => void }) {
    const lessMotion = useLessMotion();
    // Keep the number on the screen when the button sits at its edge.
    const left = Math.min(window.innerWidth - 40, Math.max(40, floater.at.x));
    const top = Math.max(80, floater.at.y);
    return (
        <motion.div
            className="dark pointer-events-none fixed z-[116]"
            style={{ left, top, x: '-50%' }}
            initial={{ y: '-50%', opacity: 0, scale: lessMotion ? 1 : 0.6 }}
            animate={lessMotion
                ? { opacity: [0, 1, 1, 0] }
                : { y: ['-50%', '-120%', '-150%', '-190%'], opacity: [0, 1, 1, 0], scale: [0.6, 1.2, 1, 1] }}
            transition={{ duration: 1.1, ease: EASE.out, times: [0, 0.2, 0.7, 1] }}
            onAnimationComplete={() => onDone(floater.id)}
            data-reward="points"
        >
            <span className="block rounded-full border border-honest-gold/40 bg-honest-void-deep/85 px-4 py-1 font-display text-3xl font-semibold text-honest-gold shadow-glow-gold-strong num">
                {floater.text}
            </span>
        </motion.div>
    );
}

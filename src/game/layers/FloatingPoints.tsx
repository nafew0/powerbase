import { motion } from 'motion/react';
import { EASE } from '@/ui/tokens';
import type { ScreenPoint } from '../types';

export interface Floater {
    id: number;
    at: ScreenPoint;
    text: string;
}

/** "+3" rising from where the points were earned (tier 1). */
export function FloatingPoints({ floater, onDone }: { floater: Floater; onDone: (id: number) => void }) {
    return (
        <motion.div
            className="pointer-events-none fixed z-[116] -translate-x-1/2 -translate-y-1/2 font-display text-3xl font-semibold text-gold-metal num"
            style={{ left: floater.at.x, top: floater.at.y }}
            initial={{ y: 0, opacity: 0, scale: 0.6 }}
            animate={{ y: -48, opacity: [0, 1, 1, 0], scale: [0.6, 1.2, 1, 1] }}
            transition={{ duration: 1, ease: EASE.out, times: [0, 0.2, 0.7, 1] }}
            onAnimationComplete={() => onDone(floater.id)}
        >
            {floater.text}
        </motion.div>
    );
}

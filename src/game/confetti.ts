import confetti from 'canvas-confetti';
import { CONFETTI_COLORS } from '@/ui/tokens';

export interface ScreenPoint {
    x: number;
    y: number;
}

function prefersReducedMotion(): boolean {
    return typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

/**
 * HONEST-coloured confetti (docs/DESIGN.md §7.1). "light" is a tier 3 burst
 * (about 40 pieces) from a point on screen; "heavy" is the tier 4 and 5 rain.
 * Does nothing when the device asks for reduced motion.
 */
export function fireConfetti(kind: 'light' | 'heavy', origin?: ScreenPoint): void {
    if (prefersReducedMotion()) return;
    const at = origin
        ? { x: origin.x / window.innerWidth, y: origin.y / window.innerHeight }
        : { x: 0.5, y: 0.45 };
    const shared = {
        colors: CONFETTI_COLORS,
        disableForReducedMotion: true,
        zIndex: 120,
        ticks: 220,
        scalar: 0.9,
    };

    if (kind === 'light') {
        void confetti({ ...shared, particleCount: 40, spread: 70, startVelocity: 28, origin: at });
        return;
    }

    void confetti({ ...shared, particleCount: 90, spread: 100, startVelocity: 45, origin: at });
    window.setTimeout(() => {
        void confetti({ ...shared, particleCount: 40, angle: 60, spread: 60, startVelocity: 55, origin: { x: 0, y: 0.7 } });
        void confetti({ ...shared, particleCount: 40, angle: 120, spread: 60, startVelocity: 55, origin: { x: 1, y: 0.7 } });
    }, 250);
}

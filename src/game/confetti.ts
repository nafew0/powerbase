import { CONFETTI_COLORS } from '@/ui/tokens';
import { isMotionReduced } from '@/ui/motionPreference';

export interface ScreenPoint {
    x: number;
    y: number;
}

/** The confetti code is its own file, loaded with the first reward (docs/DEV_PLAN.md P6). */
export const loadConfetti = () => import('canvas-confetti').then(module => module.default);

/**
 * HONEST-coloured confetti (docs/DESIGN.md §7.1). "light" is a tier 3 burst
 * (40 pieces) from a point on screen; "heavy" is the tier 4 and 5 rain (150).
 * Does nothing when the device or the member asks for less motion.
 */
export async function fireConfetti(kind: 'light' | 'heavy', origin?: ScreenPoint): Promise<void> {
    if (isMotionReduced()) return;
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
    const confetti = await loadConfetti().catch(() => null);
    if (!confetti) return; // offline: the reward still shows, only the paper is missing

    if (kind === 'light') {
        void confetti({ ...shared, particleCount: 40, spread: 70, startVelocity: 28, origin: at });
        return;
    }

    void confetti({ ...shared, particleCount: 80, spread: 100, startVelocity: 45, origin: at });
    window.setTimeout(() => {
        void confetti({ ...shared, particleCount: 35, angle: 60, spread: 60, startVelocity: 55, origin: { x: 0, y: 0.7 } });
        void confetti({ ...shared, particleCount: 35, angle: 120, spread: 60, startVelocity: 55, origin: { x: 1, y: 0.7 } });
    }, 250);
}

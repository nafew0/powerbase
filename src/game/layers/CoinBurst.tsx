import { motion } from 'motion/react';
import { Coin } from '@/ui/Coin';
import { EASE } from '@/ui/tokens';
import type { ScreenPoint } from '../types';

export interface Burst {
    id: number;
    from: ScreenPoint;
    to: ScreenPoint;
    count: number;
    points: number;
    /** The points are already in the member's total (see useGame). */
    counted: boolean;
}

/** Coins arc from where points were earned into the top-bar points pill (tier 1). */
export function CoinBurst({ burst, onLand }: { burst: Burst; onLand: (burst: Burst) => void }) {
    const dx = burst.to.x - burst.from.x;
    const dy = burst.to.y - burst.from.y;

    return (
        <>
            {Array.from({ length: burst.count }, (_, i) => {
                const spread = (i - (burst.count - 1) / 2) * 34;
                const lift = 70 + i * 18;
                const isLast = i === burst.count - 1;
                return (
                    <motion.div
                        key={i}
                        className="pointer-events-none fixed z-[115]"
                        style={{ left: burst.from.x - 12, top: burst.from.y - 12 }}
                        initial={{ x: 0, y: 0, scale: 0.4, opacity: 0 }}
                        animate={{
                            x: [0, spread, dx],
                            y: [0, -lift, dy],
                            scale: [0.4, 1.2, 0.75],
                            opacity: [0, 1, 1],
                            rotateY: [0, 180, 540],
                        }}
                        transition={{ duration: 0.75, delay: i * 0.08, times: [0, 0.4, 1], ease: [EASE.outSoft, EASE.inOut] }}
                        onAnimationComplete={isLast ? () => onLand(burst) : undefined}
                        data-reward="coin"
                    >
                        <Coin size={24} className="pb-coin-glow" />
                    </motion.div>
                );
            })}
        </>
    );
}

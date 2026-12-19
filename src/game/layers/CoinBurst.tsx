import { motion } from 'motion/react';
import { Coin } from '@/ui/Coin';
import { EASE } from '@/ui/tokens';
import type { ScreenPoint } from '../types';

export interface Burst {
    id: number;
    from: ScreenPoint;
    to: ScreenPoint;
    count: number;
}

/** Coins arc from where points were earned into the top-bar points pill (tier 1). */
export function CoinBurst({ burst, onLand }: { burst: Burst; onLand: (id: number) => void }) {
    const dx = burst.to.x - burst.from.x;
    const dy = burst.to.y - burst.from.y;

    return (
        <>
            {Array.from({ length: burst.count }, (_, i) => {
                const spread = (i - (burst.count - 1) / 2) * 26;
                const lift = 70 + i * 18;
                const isLast = i === burst.count - 1;
                return (
                    <motion.div
                        key={i}
                        className="pointer-events-none fixed z-[115]"
                        style={{ left: burst.from.x - 11, top: burst.from.y - 11 }}
                        initial={{ x: 0, y: 0, scale: 0.4, opacity: 0 }}
                        animate={{
                            x: [0, spread, dx],
                            y: [0, -lift, dy],
                            scale: [0.4, 1.15, 0.7],
                            opacity: [0, 1, 1],
                            rotate: [0, 180, 360],
                        }}
                        transition={{ duration: 0.75, delay: i * 0.08, ease: EASE.outSoft, times: [0, 0.4, 1] }}
                        onAnimationComplete={isLast ? () => onLand(burst.id) : undefined}
                    >
                        <Coin size={22} />
                    </motion.div>
                );
            })}
        </>
    );
}

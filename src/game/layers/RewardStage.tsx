import { AnimatePresence } from 'motion/react';
import { CelebrationOverlay } from './CelebrationOverlay';
import { CoinBurst, type Burst } from './CoinBurst';
import { FloatingPoints, type Floater } from './FloatingPoints';
import { PodiumReveal } from './PodiumReveal';
import { RewardToasts, type ToastItem } from './RewardToasts';
import type { OverlayEvent } from '../types';

interface RewardStageProps {
    bursts: Burst[];
    onLand: (burst: Burst) => void;
    floaters: Floater[];
    onFloaterDone: (id: number) => void;
    toasts: ToastItem[];
    overlay: { id: number; event: OverlayEvent } | null;
    onCloseOverlay: () => void;
}

/** Everything a reward draws. Loaded after the page (see RewardProvider). */
export default function RewardStage({ bursts, onLand, floaters, onFloaterDone, toasts, overlay, onCloseOverlay }: RewardStageProps) {
    return (
        <>
            {bursts.map(burst => <CoinBurst key={burst.id} burst={burst} onLand={onLand} />)}
            {floaters.map(floater => <FloatingPoints key={floater.id} floater={floater} onDone={onFloaterDone} />)}
            <RewardToasts toasts={toasts} />
            <AnimatePresence>
                {overlay?.event.tier === 4 && <CelebrationOverlay key={overlay.id} event={overlay.event} onClose={onCloseOverlay} />}
                {overlay?.event.tier === 5 && <PodiumReveal key={overlay.id} event={overlay.event} onClose={onCloseOverlay} />}
            </AnimatePresence>
        </>
    );
}

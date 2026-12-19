import { useEffect, useRef, useState } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import { Badge } from '@/ui/Badge';
import { EASE, SPRING_REWARD } from '@/ui/tokens';
import type { OverlayEvent } from '../types';

type AchievementEvent = Extract<OverlayEvent, { tier: 4 }>;

/** Tier 4: full-screen badge reveal with light rays, a spring flip and a fanfare. */
export function CelebrationOverlay({ event, onClose }: { event: AchievementEvent; onClose: () => void }) {
    const reduceMotion = useReducedMotion();
    const continueRef = useRef<HTMLButtonElement>(null);
    const [shared, setShared] = useState(false);

    useEffect(() => {
        const previous = document.activeElement as HTMLElement | null;
        continueRef.current?.focus();
        const onKey = (e: KeyboardEvent) => {
            if (e.key === 'Escape') onClose();
        };
        document.addEventListener('keydown', onKey);
        return () => {
            document.removeEventListener('keydown', onKey);
            previous?.focus?.();
        };
    }, [onClose]);

    const share = async () => {
        const text = `${event.title} on PowerBase`;
        try {
            if (navigator.share) {
                await navigator.share({ title: 'PowerBase', text });
            } else {
                await navigator.clipboard.writeText(text);
                setShared(true);
            }
        } catch {
            // The member closed the share sheet; nothing to do.
        }
    };

    return (
        <motion.div
            role="dialog"
            aria-modal="true"
            aria-labelledby="pb-celebration-title"
            className="fixed inset-0 z-[110] flex items-center justify-center overflow-hidden p-6"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.42, ease: EASE.out }}
            onClick={onClose}
        >
            <div className="absolute inset-0 bg-honest-void-deep/85 backdrop-blur-md" />
            <div className="pb-celebration-glow absolute inset-0 opacity-90" />

            <div className="relative flex max-w-sm flex-col items-center text-center" onClick={e => e.stopPropagation()}>
                <div className="relative">
                    {!reduceMotion && (
                        <div aria-hidden="true" className="pointer-events-none absolute left-1/2 top-1/2 h-[44rem] w-[44rem] -translate-x-1/2 -translate-y-1/2">
                            <motion.div
                                className="pb-rays h-full w-full rounded-full"
                                animate={{ rotate: 360 }}
                                transition={{ duration: 40, ease: 'linear', repeat: Infinity }}
                            />
                        </div>
                    )}
                    <motion.div
                        style={{ perspective: 800 }}
                        initial={reduceMotion ? { opacity: 0 } : { rotateY: 100, scale: 0.3, opacity: 0 }}
                        animate={reduceMotion ? { opacity: 1 } : { rotateY: 0, scale: 1, opacity: 1 }}
                        transition={reduceMotion ? { duration: 0.3 } : { ...SPRING_REWARD, delay: 0.15 }}
                        className="pb-glow-drop"
                    >
                        <Badge kind={event.badge} size={148} />
                    </motion.div>
                </div>

                <motion.p
                    className="eyebrow mt-8 text-pb-accent-text"
                    initial={{ opacity: 0, y: 12 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.7, delay: 0.45, ease: EASE.out }}
                >
                    Achievement unlocked
                </motion.p>
                <motion.h2
                    id="pb-celebration-title"
                    className="mt-2 text-4xl font-semibold text-gold-metal"
                    initial={{ opacity: 0, y: 16 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.7, delay: 0.55, ease: EASE.out }}
                >
                    {event.title}
                </motion.h2>
                {event.detail && (
                    <motion.p
                        className="mt-3 text-honest-starlight/85"
                        initial={{ opacity: 0, y: 16 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ duration: 0.7, delay: 0.65, ease: EASE.out }}
                    >
                        {event.detail}
                    </motion.p>
                )}

                <motion.div
                    className="mt-8 flex gap-3"
                    initial={{ opacity: 0, y: 16 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.7, delay: 0.8, ease: EASE.out }}
                >
                    <button type="button" className="btn-secondary border-honest-void-3 text-honest-gold" onClick={share}>
                        {shared ? 'Copied' : 'Share'}
                    </button>
                    <button ref={continueRef} type="button" className="btn btn-primary bg-honest-gold text-honest-void" onClick={onClose}>
                        Continue
                    </button>
                </motion.div>
            </div>
        </motion.div>
    );
}

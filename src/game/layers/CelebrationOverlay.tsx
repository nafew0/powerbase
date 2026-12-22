import { useEffect, useRef, useState } from 'react';
import { motion } from 'motion/react';
import { Badge } from '@/ui/Badge';
import { useLessMotion } from '@/ui/motionPreference';
import { EASE, SPRING_REWARD } from '@/ui/tokens';
import { fireConfetti } from '../confetti';
import { playSound } from '../sound';
import type { OverlayEvent } from '../types';
import { TAP_GUARD_MS, useOverlay } from './useOverlay';

type AchievementEvent = Extract<OverlayEvent, { tier: 4 }>;

/** Tier 4: full-screen badge reveal with light rays, a spring flip and a fanfare. */
export function CelebrationOverlay({ event, onClose }: { event: AchievementEvent; onClose: () => void }) {
    const lessMotion = useLessMotion();
    const panel = useRef<HTMLDivElement>(null);
    const openedAt = useRef(Date.now());
    const [shared, setShared] = useState(false);
    useOverlay(panel, onClose);

    useEffect(() => {
        const timers = [
            window.setTimeout(() => playSound('fanfare'), 60),
            window.setTimeout(() => void fireConfetti('heavy'), 420),
        ];
        return () => timers.forEach(window.clearTimeout);
    }, []);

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

    const rise = (delay: number) => (lessMotion ? {} : {
        initial: { opacity: 0, y: 16 },
        animate: { opacity: 1, y: 0 },
        transition: { duration: 0.7, delay, ease: EASE.out },
    });

    return (
        <motion.div
            role="dialog"
            aria-modal="true"
            aria-labelledby="pb-celebration-title"
            className="dark fixed inset-0 z-[118] flex items-center justify-center overflow-hidden p-6"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.42, ease: EASE.out }}
            onClick={() => { if (Date.now() - openedAt.current > TAP_GUARD_MS) onClose(); }}
            data-reward="achievement"
        >
            <div className="absolute inset-0 bg-honest-void-deep/95 backdrop-blur-md" />
            <div className="pb-stars absolute inset-0 opacity-100" />
            <div className="pb-celebration-glow absolute inset-0" />

            <div ref={panel} className="relative flex max-w-lg flex-col items-center text-center" onClick={e => e.stopPropagation()}>
                <div className="relative">
                    {!lessMotion && (
                        <motion.div
                            aria-hidden="true"
                            className="pointer-events-none absolute left-1/2 top-1/2 h-[44rem] w-[44rem]"
                            style={{ x: '-50%', y: '-50%' }}
                            initial={{ opacity: 0, scale: 0.5 }}
                            animate={{ opacity: 1, scale: 1 }}
                            transition={{ duration: 1.4, ease: EASE.out }}
                        >
                            <motion.div
                                className="pb-rays h-full w-full rounded-full"
                                animate={{ rotate: 360 }}
                                transition={{ duration: 40, ease: 'linear', repeat: Infinity }}
                            />
                        </motion.div>
                    )}
                    <motion.div
                        initial={lessMotion ? false : { rotateY: 200, scale: 0.2, opacity: 0, transformPerspective: 900 }}
                        animate={{ rotateY: 0, scale: 1, opacity: 1, transformPerspective: 900 }}
                        transition={{ ...SPRING_REWARD, stiffness: 160, damping: 14, delay: 0.15, opacity: { duration: 0.2, delay: 0.15 } }}
                        className="pb-glow-drop"
                    >
                        <Badge kind={event.badge} size={156} />
                    </motion.div>
                </div>

                <motion.p className="eyebrow mt-8 text-honest-gold" {...rise(0.45)}>
                    {event.away ? 'While you were away' : 'Achievement unlocked'}
                </motion.p>
                <motion.h2 id="pb-celebration-title" className="mt-2 text-balance text-4xl font-semibold num sm:text-5xl" {...rise(0.55)}>
                    {/* A gradient per line, also when the title wraps */}
                    <span className="text-gold-metal [-webkit-box-decoration-break:clone] [box-decoration-break:clone]">{event.title}</span>
                </motion.h2>
                {event.detail && <motion.p className="mt-3 max-w-sm text-balance text-honest-starlight/85" {...rise(0.65)}>{event.detail}</motion.p>}

                {event.also && (
                    <motion.ul className="mt-6 flex flex-wrap justify-center gap-2" aria-label="Also earned" {...rise(0.85)}>
                        {event.also.map((item, i) => (
                            <li key={i} className="flex items-center gap-2 rounded-full border border-honest-void-3 bg-honest-void-2/80 py-1 pl-1 pr-3 text-sm text-honest-starlight">
                                <Badge kind={item.badge} size={28} />
                                {item.title}
                            </li>
                        ))}
                    </motion.ul>
                )}

                <motion.div className="mt-8 flex gap-3" {...rise(0.8)}>
                    <button type="button" className="btn-secondary min-h-11" onClick={share}>{shared ? 'Copied' : 'Share'}</button>
                    <button type="button" className="btn-primary min-h-11" onClick={onClose}>Continue</button>
                </motion.div>
            </div>
        </motion.div>
    );
}

import { useEffect, useRef } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import { Badge } from '@/ui/Badge';
import { EASE, SPRING_REWARD } from '@/ui/tokens';
import { fireConfetti } from '../confetti';
import { playSound } from '../sound';
import type { OverlayEvent, PodiumEntry } from '../types';

type CeremonyEvent = Extract<OverlayEvent, { tier: 5 }>;

const PODIUM_HEIGHT: Record<number, number> = { 1: 132, 2: 96, 3: 72 };
// Reveal order: 5, 4, then 3, 2, 1 (docs/DESIGN.md §7.1), in seconds
const REVEAL_AT: Record<number, number> = { 5: 0.5, 4: 0.85, 3: 1.25, 2: 1.65, 1: 2.15 };

function Initials({ entry, size }: { entry: PodiumEntry; size: number }) {
    const letters = entry.name.split(' ').map(part => part[0]).join('').slice(0, 2).toUpperCase();
    return entry.avatarUrl ? (
        <img src={entry.avatarUrl} alt="" className="rounded-full object-cover" style={{ width: size, height: size }} />
    ) : (
        <span
            className="flex items-center justify-center rounded-full bg-pb-raised font-semibold text-honest-starlight"
            style={{ width: size, height: size }}
        >
            {letters}
        </span>
    );
}

/** Tier 5: the Monday ceremony. Places 5 and 4 slide in, then the podium rises 3, 2, 1. */
export function PodiumReveal({ event, onClose }: { event: CeremonyEvent; onClose: () => void }) {
    const reduceMotion = useReducedMotion();
    const continueRef = useRef<HTMLButtonElement>(null);
    const speed = reduceMotion ? 0 : 1;
    const byRank = new Map(event.podium.map(entry => [entry.rank, entry]));

    useEffect(() => {
        const previous = document.activeElement as HTMLElement | null;
        continueRef.current?.focus();
        const onKey = (e: KeyboardEvent) => {
            if (e.key === 'Escape') onClose();
        };
        document.addEventListener('keydown', onKey);
        const fanfare = window.setTimeout(() => {
            playSound('fanfare');
            fireConfetti('heavy');
        }, REVEAL_AT[1] * 1000 * speed);
        return () => {
            document.removeEventListener('keydown', onKey);
            window.clearTimeout(fanfare);
            previous?.focus?.();
        };
    }, [onClose, speed]);

    return (
        <motion.div
            role="dialog"
            aria-modal="true"
            aria-labelledby="pb-ceremony-title"
            className="fixed inset-0 z-[110] flex items-center justify-center overflow-y-auto p-6"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.42, ease: EASE.out }}
        >
            <div className="absolute inset-0 bg-honest-void-deep/90 backdrop-blur-md" />
            <div className="pb-ceremony-glow absolute inset-0" />

            <div className="relative w-full max-w-md text-center">
                <p className="eyebrow text-honest-gold">Weekly results</p>
                <h2 id="pb-ceremony-title" className="mt-2 text-4xl font-semibold text-gold-metal">
                    {event.weekLabel}
                </h2>

                <div className="mt-6 space-y-2">
                    {[5, 4].map(rank => {
                        const entry = byRank.get(rank);
                        if (!entry) return null;
                        return (
                            <motion.div
                                key={rank}
                                className="flex items-center gap-3 rounded-2xl border border-honest-void-3 bg-honest-void-2/80 px-4 py-2 text-left"
                                initial={{ opacity: 0, x: -24 }}
                                animate={{ opacity: 1, x: 0 }}
                                transition={{ duration: 0.42, delay: REVEAL_AT[rank] * speed, ease: EASE.out }}
                            >
                                <span className="w-6 font-display text-lg text-honest-silver num">{rank}</span>
                                <Initials entry={entry} size={32} />
                                <span className="flex-1 truncate text-honest-starlight">{entry.name}</span>
                                <span className="text-sm text-honest-silver num">{entry.points} pts</span>
                            </motion.div>
                        );
                    })}
                </div>

                <div className="mt-8 flex items-end justify-center gap-3">
                    {[2, 1, 3].map(rank => {
                        const entry = byRank.get(rank);
                        if (!entry) return <div key={rank} className="w-24" />;
                        const badge = rank === 1 ? 'gold' : 'silver';
                        return (
                            <div key={rank} className="flex w-24 flex-col items-center">
                                <motion.div
                                    className="mb-2 flex flex-col items-center"
                                    initial={{ opacity: 0, y: 16, scale: 0.6 }}
                                    animate={{ opacity: 1, y: 0, scale: 1 }}
                                    transition={reduceMotion ? { duration: 0 } : { ...SPRING_REWARD, delay: REVEAL_AT[rank] + 0.25 }}
                                >
                                    <Badge kind={badge} size={rank === 1 ? 44 : 34} />
                                    <span className="mt-1 max-w-full truncate text-sm font-semibold text-honest-starlight">{entry.name}</span>
                                    <span className="text-xs text-honest-silver num">{entry.points} pts</span>
                                </motion.div>
                                <motion.div
                                    className={`flex w-full items-start justify-center rounded-t-2xl border border-b-0 border-primary-500/40 pt-2 ${rank === 1 ? 'pb-podium-gold' : 'pb-podium-silver'}`}
                                    initial={{ height: 0 }}
                                    animate={{ height: PODIUM_HEIGHT[rank] }}
                                    transition={{ duration: 0.7, delay: REVEAL_AT[rank] * speed, ease: EASE.out }}
                                >
                                    <span className="font-display text-3xl text-honest-starlight num">{rank}</span>
                                </motion.div>
                            </div>
                        );
                    })}
                </div>

                {event.me && (
                    <motion.div
                        className="mt-6 flex items-center justify-center gap-3 rounded-2xl border border-primary-500/50 bg-honest-void-2/80 px-4 py-3"
                        initial={{ opacity: 0, y: 16 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ duration: 0.7, delay: (REVEAL_AT[1] + 0.8) * speed, ease: EASE.out }}
                    >
                        {event.me.badge && <Badge kind={event.me.badge} size={36} />}
                        <span className="text-honest-starlight">
                            You placed <span className="font-display text-2xl text-honest-gold num">#{event.me.rank}</span> with{' '}
                            <span className="num">{event.me.points}</span> points
                        </span>
                    </motion.div>
                )}

                <button ref={continueRef} type="button" className="btn btn-primary mt-8 bg-honest-gold text-honest-void" onClick={onClose}>
                    Continue
                </button>
            </div>
        </motion.div>
    );
}

import { useEffect, useRef } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Coin } from '@/ui/Coin';
import { StreakFlame } from '@/ui/StreakFlame';
import { Tick } from '@/ui/Tick';
import { useLessMotion } from '@/ui/motionPreference';
import { EASE, SPRING_REWARD } from '@/ui/tokens';
import { fireConfetti } from '../confetti';
import type { Milestone, ScreenPoint } from '../types';

export interface ToastItem {
    id: number;
    icon: 'coin' | 'flame' | 'star' | 'tick';
    eyebrow?: string;
    title: string;
    detail?: string;
    streakDay?: number;
    /** Milestones that came at the same time. */
    lines?: Milestone[];
    /** Where the gold burst starts: behind this card, or at a point on the page. */
    burst?: 'toast' | ScreenPoint;
}

/** Four-point star from the logo's family. */
function Star({ size = 24 }: { size?: number }) {
    return (
        <svg viewBox="0 0 24 24" width={size} height={size} aria-hidden="true">
            <path d="M12 1.5 L14.3 9.7 L22.5 12 L14.3 14.3 L12 22.5 L9.7 14.3 L1.5 12 L9.7 9.7 Z" className="fill-honest-gold" />
        </svg>
    );
}

/** The day number turns over from yesterday's to today's. */
function DayFlip({ day }: { day: number }) {
    const lessMotion = useLessMotion();
    const face = 'col-start-1 row-start-1 [backface-visibility:hidden]';
    if (lessMotion) return <span className="font-display text-xl num">{day}</span>;
    return (
        <span className="inline-grid font-display text-xl num" style={{ perspective: 200 }}>
            <motion.span className={face} aria-hidden="true" initial={{ rotateX: 0 }} animate={{ rotateX: -180 }} transition={{ duration: 0.6, delay: 0.35, ease: EASE.inOut }}>
                {day - 1}
            </motion.span>
            <motion.span className={face} initial={{ rotateX: 180 }} animate={{ rotateX: 0 }} transition={{ duration: 0.6, delay: 0.35, ease: EASE.inOut }}>
                {day}
            </motion.span>
        </span>
    );
}

function Toast({ toast }: { toast: ToastItem }) {
    const lessMotion = useLessMotion();
    const icon = useRef<HTMLSpanElement>(null);
    const { burst } = toast;

    useEffect(() => {
        if (!burst) return;
        const timer = window.setTimeout(() => {
            const rect = icon.current?.getBoundingClientRect();
            const here = rect && { x: rect.left + rect.width / 2, y: rect.top };
            void fireConfetti('light', burst === 'toast' ? here : burst);
        }, 200);
        return () => window.clearTimeout(timer);
    }, [burst]);

    return (
        <motion.div
            layout={!lessMotion}
            initial={lessMotion ? { opacity: 0 } : { opacity: 0, y: 28, scale: 0.9 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={lessMotion ? { opacity: 0 } : { opacity: 0, y: 12, scale: 0.96 }}
            transition={{ duration: 0.42, ease: EASE.out }}
            className="dark w-full max-w-sm rounded-2xl border border-honest-gold/40 bg-honest-void-2/95 px-4 py-3 text-honest-starlight shadow-glow-gold-strong backdrop-blur-xl sm:w-auto sm:min-w-[17rem]"
            data-reward={toast.icon === 'flame' ? 'streak' : 'milestone'}
        >
            {toast.eyebrow && <p className="eyebrow mb-2 text-honest-gold">{toast.eyebrow}</p>}
            <div className="flex items-center gap-3">
                <span ref={icon} className="relative flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-honest-void-3">
                    {!lessMotion && (
                        <motion.span
                            className="absolute inset-0 rounded-full bg-honest-gold/50 blur-md"
                            initial={{ scale: 0.3, opacity: 0 }}
                            animate={{ scale: [0.3, 2.1, 1.2], opacity: [0, 0.9, 0] }}
                            transition={{ duration: 1.1, delay: 0.15, ease: EASE.out }}
                        />
                    )}
                    <motion.span
                        className="relative flex"
                        initial={lessMotion ? false : { scale: 0.2, rotate: -25 }}
                        animate={{ scale: 1, rotate: 0 }}
                        transition={{ ...SPRING_REWARD, delay: 0.1 }}
                    >
                        {toast.icon === 'coin' && <Coin size={24} />}
                        {toast.icon === 'flame' && <StreakFlame days={toast.streakDay ?? 1} size={28} flare />}
                        {toast.icon === 'star' && <Star />}
                        {toast.icon === 'tick' && <Tick size={28} draw delay={0.25} />}
                    </motion.span>
                </span>
                <span className="min-w-0">
                    <span className="block font-semibold">
                        {toast.icon === 'flame' ? <span className="inline-flex items-baseline gap-1.5">Day <DayFlip day={toast.streakDay ?? 1} /> {toast.title}</span> : toast.title}
                    </span>
                    {toast.detail && <span className="block text-sm text-honest-silver">{toast.detail}</span>}
                </span>
            </div>
            {toast.lines && (
                <ul className="mt-2 space-y-1.5 border-t border-honest-void-3 pt-2">
                    {toast.lines.map((line, i) => (
                        <motion.li
                            key={line.title}
                            className="flex items-start gap-3 text-sm"
                            initial={lessMotion ? false : { opacity: 0, x: -10 }}
                            animate={{ opacity: 1, x: 0 }}
                            transition={{ duration: 0.42, delay: 0.5 + i * 0.12, ease: EASE.out }}
                        >
                            <span className="flex w-11 shrink-0 justify-center pt-0.5">{line.icon === 'tick' ? <Tick size={18} draw delay={0.6 + i * 0.12} /> : <Star size={16} />}</span>
                            <span>{line.title}</span>
                        </motion.li>
                    ))}
                </ul>
            )}
        </motion.div>
    );
}

/** Reward cards for tiers 2 and 3. Above the phone tab bar; bottom right on desktop. */
export function RewardToasts({ toasts }: { toasts: ToastItem[] }) {
    return (
        // RewardProvider announces each reward to screen readers, so this part is only for the eyes.
        <div
            className="pointer-events-none fixed inset-x-0 bottom-24 z-[112] flex flex-col items-center gap-2 px-4 lg:bottom-6 lg:left-auto lg:right-6 lg:items-end lg:px-0"
            aria-hidden="true"
        >
            <AnimatePresence initial={false}>
                {toasts.map(toast => <Toast key={toast.id} toast={toast} />)}
            </AnimatePresence>
        </div>
    );
}

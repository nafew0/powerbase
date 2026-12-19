import { AnimatePresence, motion } from 'motion/react';
import { Sparkles } from 'lucide-react';
import { Coin } from '@/ui/Coin';
import { StreakFlame } from '@/ui/StreakFlame';
import { EASE } from '@/ui/tokens';

export interface ToastItem {
    id: number;
    icon: 'coin' | 'flame' | 'star';
    title: string;
    detail?: string;
    streakDay?: number;
}

/** Small reward cards for tiers 1–3. Above the phone tab bar; bottom right on desktop. */
export function RewardToasts({ toasts }: { toasts: ToastItem[] }) {
    return (
        <div
            className="pointer-events-none fixed inset-x-0 bottom-24 z-[112] flex flex-col items-center gap-2 px-4 lg:bottom-6 lg:left-auto lg:right-6 lg:items-end"
            aria-live="polite"
        >
            <AnimatePresence initial={false}>
                {toasts.map(toast => (
                    <motion.div
                        key={toast.id}
                        layout
                        initial={{ opacity: 0, y: 24, scale: 0.92 }}
                        animate={{ opacity: 1, y: 0, scale: 1 }}
                        exit={{ opacity: 0, y: 12, scale: 0.96 }}
                        transition={{ duration: 0.42, ease: EASE.out }}
                        className="glass flex min-w-[220px] max-w-sm items-center gap-3 rounded-2xl border border-primary-500/40 px-4 py-3 shadow-glow-gold"
                    >
                        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-pb-raised">
                            {toast.icon === 'coin' && <Coin size={22} />}
                            {toast.icon === 'flame' && <StreakFlame days={toast.streakDay ?? 1} size={24} flare />}
                            {toast.icon === 'star' && <Sparkles className="h-5 w-5 text-pb-accent-text" />}
                        </span>
                        <span className="min-w-0">
                            <span className="block font-semibold text-pb-text">{toast.title}</span>
                            {toast.detail && <span className="block text-sm text-pb-muted">{toast.detail}</span>}
                        </span>
                    </motion.div>
                ))}
            </AnimatePresence>
        </div>
    );
}

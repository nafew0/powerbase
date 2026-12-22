import { useCallback, useEffect, useRef, useState } from 'react';
import { motion } from 'motion/react';
import { Avatar } from '@/ui/Avatar';
import { Badge } from '@/ui/Badge';
import { useLessMotion } from '@/ui/motionPreference';
import { EASE, SPRING_REWARD } from '@/ui/tokens';
import { fireConfetti } from '../confetti';
import { DRUMROLL_SECONDS, playSound } from '../sound';
import type { OverlayEvent, PodiumEntry } from '../types';
import { TAP_GUARD_MS, useOverlay } from './useOverlay';

type CeremonyEvent = Extract<OverlayEvent, { tier: 5 }>;

// Places 5 to 1 (docs/DESIGN.md §7.1), in seconds. First place rises on the cymbal.
const ROLL_AT = 0.3;
const FIRST_AT = ROLL_AT + DRUMROLL_SECONDS;
const RISE_AT: Record<number, number> = { 5: 0.9, 4: 1.6, 3: 2.4, 2: 3.3, 1: FIRST_AT };
const ME_AT = FIRST_AT + 0.9;
const DONE_AT = FIRST_AT + 1.8;

const STAGE = [4, 2, 1, 3, 5]; // left to right
const HEIGHT: Record<number, number> = { 1: 168, 2: 124, 3: 92, 4: 58, 5: 40 };

/** "Maya Reyes" becomes "Maya R." so five names fit on a phone. */
function shortName(name: string): string {
    const [first, ...rest] = name.trim().split(/\s+/);
    const last = rest[rest.length - 1];
    return last ? `${first} ${last[0]}.` : first;
}

function Place({ entry, still }: { entry: PodiumEntry; still: boolean }) {
    const { rank } = entry;
    const at = RISE_AT[rank];
    const first = rank === 1;
    return (
        <li className="relative flex min-w-0 flex-1 flex-col items-center" aria-label={`Number ${rank}: ${entry.name}, ${entry.points} points`}>
            {first && (
                <motion.span
                    aria-hidden="true"
                    className="pb-spotlight pointer-events-none absolute -top-16 bottom-0 left-1/2 w-[190%]"
                    style={{ x: '-50%' }}
                    initial={still ? false : { opacity: 0 }}
                    animate={{ opacity: 1 }}
                    transition={{ duration: 1.2, delay: at }}
                />
            )}
            <motion.div
                className="relative mb-2 flex w-full flex-col items-center"
                initial={still ? false : { opacity: 0, y: 26, scale: 0.5 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                transition={{ ...SPRING_REWARD, stiffness: 260, delay: at + 0.22 }}
            >
                <span className="relative">
                    <Avatar name={entry.name} src={entry.avatarUrl} size={first ? 64 : rank <= 3 ? 48 : 38} tier={first ? 'gold' : 'silver'} />
                    <Badge kind={first ? 'gold' : 'silver'} size={first ? 30 : 22} className="!absolute -bottom-2 -right-2" />
                </span>
                <span className="mt-3 w-full truncate text-center text-xs font-semibold text-honest-starlight sm:text-sm">{shortName(entry.name)}</span>
                <span className="text-xs text-honest-silver num">{entry.points} pts</span>
            </motion.div>
            <motion.div
                className={`flex w-full items-start justify-center rounded-t-xl border border-b-0 pt-2 ${first ? 'pb-podium-gold border-honest-gold/60' : 'pb-podium-silver border-honest-silver/25'}`}
                initial={still ? false : { height: 0, opacity: 0 }}
                animate={{ height: HEIGHT[rank], opacity: 1 }}
                transition={{ duration: 0.8, delay: at, ease: EASE.out, opacity: { duration: 0.15, delay: at } }}
            >
                <span className={`font-display num ${first ? 'text-4xl text-honest-gold' : rank <= 3 ? 'text-2xl text-honest-starlight' : 'text-lg text-honest-silver'}`}>{rank}</span>
            </motion.div>
        </li>
    );
}

/** Tier 5: the Monday ceremony. The podium rises 5, 4, 3, 2, 1, then the member's own place. */
export function PodiumReveal({ event, onClose }: { event: CeremonyEvent; onClose: () => void }) {
    const lessMotion = useLessMotion();
    const panel = useRef<HTMLDivElement>(null);
    const openedAt = useRef(Date.now());
    const [skipped, setSkipped] = useState(lessMotion);
    const [done, setDone] = useState(lessMotion);
    useOverlay(panel, onClose);

    // First tap: straight to the result. Next tap or Escape: back to the page.
    const advance = useCallback(() => {
        if (done) onClose();
        else { setSkipped(true); setDone(true); }
    }, [done, onClose]);

    useEffect(() => {
        const timers: number[] = [];
        const later = (seconds: number, run: () => void) => timers.push(window.setTimeout(run, seconds * 1000));
        let quiet = () => {};
        if (!skipped) later(ROLL_AT, () => { quiet = playSound('drumroll'); });
        later(skipped ? 0.1 : FIRST_AT, () => {
            playSound('fanfare');
            void fireConfetti('heavy');
        });
        if (!skipped) later(DONE_AT, () => setDone(true));
        return () => {
            timers.forEach(window.clearTimeout);
            if (timers.length) quiet();
        };
    }, [skipped]);

    const rows = new Map(event.podium.map(entry => [entry.rank, entry]));

    return (
        <motion.div
            role="dialog"
            aria-modal="true"
            aria-labelledby="pb-ceremony-title"
            className="dark fixed inset-0 z-[118] overflow-y-auto"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.42, ease: EASE.out }}
            onClick={() => { if (Date.now() - openedAt.current > TAP_GUARD_MS) advance(); }}
            data-reward="ceremony"
        >
            <div className="fixed inset-0 bg-honest-void-deep/95 backdrop-blur-md" />
            <div className="pb-stars fixed inset-0 opacity-100" />
            <div className="pb-ceremony-glow fixed inset-0" />

            {/* Remounting on skip puts every piece in its final place at once. */}
            <div className="relative flex min-h-full flex-col items-center justify-center gap-6 px-4 py-8">
            <div key={String(skipped)} className="flex w-full max-w-xl flex-col items-center text-center">
                <motion.div initial={skipped ? false : { opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.7, delay: 0.15, ease: EASE.out }}>
                    <p className="eyebrow text-honest-gold">Last week’s results</p>
                    <h2 id="pb-ceremony-title" className="mt-2 text-4xl font-semibold text-gold-metal num sm:text-5xl">{event.weekLabel}</h2>
                </motion.div>

                <ol className="mt-6 flex h-[21rem] w-full items-end justify-center gap-1.5 border-b border-honest-gold/40 sm:gap-3">
                    {STAGE.map(rank => {
                        const entry = rows.get(rank);
                        return entry ? <Place key={rank} entry={entry} still={skipped} /> : null;
                    })}
                </ol>

                <motion.div
                    className="mt-6 flex min-h-[4.5rem] w-full max-w-md items-center justify-center gap-4 rounded-2xl border border-honest-gold/50 bg-honest-void-2/80 px-4 py-3"
                    initial={skipped ? false : { opacity: 0, y: 18 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.7, delay: ME_AT, ease: EASE.out }}
                >
                    {event.me ? (
                        <>
                            {event.me.badge && (
                                <motion.span
                                    className="flex"
                                    initial={skipped ? false : { rotateY: 180, scale: 0.4, transformPerspective: 600 }}
                                    animate={{ rotateY: 0, scale: 1, transformPerspective: 600 }}
                                    transition={{ ...SPRING_REWARD, stiffness: 180, delay: ME_AT + 0.25 }}
                                >
                                    <Badge kind={event.me.badge} size={48} />
                                </motion.span>
                            )}
                            <span className="text-left text-honest-starlight">
                                <span className="block text-lg">
                                    You placed <span className="font-display text-3xl text-honest-gold num">#{event.me.rank}</span>
                                </span>
                                <span className="block text-sm text-honest-silver">
                                    <span className="num">{event.me.points}</span> points{event.me.badge ? '' : '. 50 in a week earns Bronze.'}
                                </span>
                            </span>
                        </>
                    ) : (
                        <span className="text-sm text-honest-starlight">
                            {event.satOut ? 'A new week has started. One post puts you on the board.' : 'A new week has started.'}
                        </span>
                    )}
                </motion.div>
            </div>
            <div ref={panel}>
                <button
                    type="button"
                    className={`min-h-11 min-w-[9rem] ${done ? 'btn-primary' : 'btn-secondary'}`}
                    onClick={e => { e.stopPropagation(); advance(); }}
                >
                    {done ? 'Continue' : 'Skip'}
                </button>
            </div>
            </div>
        </motion.div>
    );
}

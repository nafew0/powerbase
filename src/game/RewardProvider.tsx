import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { AnimatePresence, useReducedMotion } from 'motion/react';
import { fireConfetti } from './confetti';
import { isSoundEnabled, onSoundSettingChange, playSound, setSoundEnabled, unlockAudio } from './sound';
import { CoinBurst, type Burst } from './layers/CoinBurst';
import { FloatingPoints, type Floater } from './layers/FloatingPoints';
import { RewardToasts, type ToastItem } from './layers/RewardToasts';
import { CelebrationOverlay } from './layers/CelebrationOverlay';
import { PodiumReveal } from './layers/PodiumReveal';
import type { OverlayEvent, RewardEvent, ScreenPoint } from './types';

interface RewardContextValue {
    /** Play a reward moment (docs/DESIGN.md §7.1). */
    celebrate: (event: RewardEvent) => void;
    /**
     * Call when the member presses the button that will earn points (post,
     * comment). Points arrive later from the database; for 3 seconds the coins
     * fly from this spot instead of the middle of the screen.
     */
    rememberOrigin: (from: Element | ScreenPoint | null | undefined) => void;
    /** The top-bar points pill registers itself as the coins' landing spot. */
    registerPointsTarget: (element: HTMLElement | null) => void;
    /** Points added on this page since load (rolled into the pill when coins land). */
    pointsGained: number;
    /** Changes every time coins land, so the pill can pulse. */
    pointsBump: number;
    /** Changes when the streak grows, so the flame can flare. */
    streakFlare: number;
    soundOn: boolean;
    setSoundOn: (on: boolean) => void;
}

const RewardContext = createContext<RewardContextValue | null>(null);

const MERGE_WINDOW_MS = 500; // tier 1 events this close together become one
const TOAST_MS = 3200;
const REMEMBER_MS = 3000; // how long a remembered origin is used for incoming points

function defaultOrigin(): ScreenPoint {
    return { x: window.innerWidth / 2, y: window.innerHeight * 0.6 };
}

export function RewardProvider({ children }: { children: ReactNode }) {
    const reduceMotion = useReducedMotion();
    const targetRef = useRef<HTMLElement | null>(null);
    const nextId = useRef(1);
    const pending = useRef<{ points: number; origin: ScreenPoint } | null>(null);
    const mergeTimer = useRef<number | null>(null);
    const remembered = useRef<{ point: ScreenPoint; at: number } | null>(null);

    const [bursts, setBursts] = useState<Array<Burst & { points: number }>>([]);
    const [floaters, setFloaters] = useState<Floater[]>([]);
    const [toasts, setToasts] = useState<ToastItem[]>([]);
    const [queue, setQueue] = useState<Array<{ id: number; event: OverlayEvent }>>([]);
    const [pointsGained, setPointsGained] = useState(0);
    const [pointsBump, setPointsBump] = useState(0);
    const [streakFlare, setStreakFlare] = useState(0);
    const [soundOn, setSoundOnState] = useState(isSoundEnabled);
    const [announcement, setAnnouncement] = useState('');

    // Audio may only start after a user gesture.
    useEffect(() => {
        const unlock = () => unlockAudio();
        window.addEventListener('pointerdown', unlock);
        window.addEventListener('keydown', unlock);
        return () => {
            window.removeEventListener('pointerdown', unlock);
            window.removeEventListener('keydown', unlock);
        };
    }, []);

    useEffect(() => onSoundSettingChange(setSoundOnState), []);

    const addToast = useCallback((toast: Omit<ToastItem, 'id'>) => {
        const id = nextId.current++;
        setToasts(current => [...current.slice(-2), { ...toast, id }]);
        window.setTimeout(() => setToasts(current => current.filter(item => item.id !== id)), TOAST_MS);
    }, []);

    const landPoints = useCallback((points: number) => {
        setPointsGained(total => total + points);
        setPointsBump(bump => bump + 1);
    }, []);

    const flushPoints = useCallback(() => {
        mergeTimer.current = null;
        const batch = pending.current;
        pending.current = null;
        if (!batch || batch.points <= 0) return;

        playSound('coin');
        setAnnouncement(`You earned ${batch.points} points`);
        setFloaters(current => [...current, { id: nextId.current++, at: batch.origin, text: `+${batch.points}` }]);

        const target = targetRef.current?.getBoundingClientRect();
        if (reduceMotion || !target) {
            landPoints(batch.points);
            if (!target) addToast({ icon: 'coin', title: `+${batch.points} points` });
            return;
        }
        setBursts(current => [
            ...current,
            {
                id: nextId.current++,
                from: batch.origin,
                to: { x: target.left + 14, y: target.top + target.height / 2 },
                count: Math.min(3, Math.max(1, Math.ceil(batch.points / 3))),
                points: batch.points,
            },
        ]);
    }, [addToast, landPoints, reduceMotion]);

    const celebrate = useCallback((event: RewardEvent) => {
        switch (event.tier) {
            case 1: {
                if (event.points <= 0) return;
                if (pending.current) {
                    pending.current.points += event.points;
                } else {
                    const recent = remembered.current && Date.now() - remembered.current.at < REMEMBER_MS ? remembered.current.point : undefined;
                    pending.current = { points: event.points, origin: event.origin ?? recent ?? defaultOrigin() };
                }
                if (mergeTimer.current === null) mergeTimer.current = window.setTimeout(flushPoints, MERGE_WINDOW_MS);
                return;
            }
            case 2: {
                playSound('streak');
                setStreakFlare(flare => flare + 1);
                setAnnouncement(`Day ${event.streakDay} streak`);
                addToast({
                    icon: 'flame',
                    streakDay: event.streakDay,
                    title: `Day ${event.streakDay} streak`,
                    detail: event.points ? `+${event.points} points today` : 'Keep posting every day',
                });
                return;
            }
            case 3: {
                playSound('milestone');
                fireConfetti('light', event.origin);
                setAnnouncement(event.title);
                addToast({ icon: 'star', title: event.title, detail: event.detail });
                return;
            }
            case 4:
            case 5: {
                const id = nextId.current++;
                setQueue(items => [...items, { id, event }]);
                return;
            }
        }
    }, [addToast, flushPoints]);

    // Start each overlay's sound when it reaches the front of the queue.
    const front = queue[0];
    const current = front?.event;
    useEffect(() => {
        if (!current) return;
        if (current.tier === 4) {
            playSound('fanfare');
            setAnnouncement(`Achievement unlocked: ${current.title}`);
            const timer = window.setTimeout(() => fireConfetti('heavy'), 350);
            return () => window.clearTimeout(timer);
        }
        playSound('drumroll');
        setAnnouncement(`Weekly results: ${current.weekLabel}`);
    }, [current]);

    useEffect(() => () => {
        if (mergeTimer.current !== null) window.clearTimeout(mergeTimer.current);
    }, []);

    const closeOverlay = useCallback(() => setQueue(items => items.slice(1)), []);
    const rememberOrigin = useCallback((from: Element | ScreenPoint | null | undefined) => {
        const point = from && 'getBoundingClientRect' in from ? originOf(from) : (from as ScreenPoint | null | undefined);
        remembered.current = point ? { point, at: Date.now() } : null;
    }, []);
    const registerPointsTarget = useCallback((element: HTMLElement | null) => {
        targetRef.current = element;
    }, []);
    const setSoundOn = useCallback((on: boolean) => {
        setSoundEnabled(on);
        if (on) {
            unlockAudio();
            playSound('tap');
        }
    }, []);

    const value = useMemo<RewardContextValue>(() => ({
        celebrate,
        rememberOrigin,
        registerPointsTarget,
        pointsGained,
        pointsBump,
        streakFlare,
        soundOn,
        setSoundOn,
    }), [celebrate, rememberOrigin, registerPointsTarget, pointsGained, pointsBump, streakFlare, soundOn, setSoundOn]);

    return (
        <RewardContext.Provider value={value}>
            {children}

            {bursts.map(burst => (
                <CoinBurst
                    key={burst.id}
                    burst={burst}
                    onLand={id => {
                        landPoints(burst.points);
                        setBursts(items => items.filter(item => item.id !== id));
                    }}
                />
            ))}
            {floaters.map(floater => (
                <FloatingPoints
                    key={floater.id}
                    floater={floater}
                    onDone={id => setFloaters(items => items.filter(item => item.id !== id))}
                />
            ))}
            <RewardToasts toasts={toasts} />
            <AnimatePresence>
                {current?.tier === 4 && <CelebrationOverlay key={front.id} event={current} onClose={closeOverlay} />}
                {current?.tier === 5 && <PodiumReveal key={front.id} event={current} onClose={closeOverlay} />}
            </AnimatePresence>
            <div className="sr-only" aria-live="polite">{announcement}</div>
        </RewardContext.Provider>
    );
}

/** Rewards API for screens. Outside the provider it does nothing, so components stay safe to render. */
export function useRewardContext(): RewardContextValue {
    const context = useContext(RewardContext);
    return context ?? {
        celebrate: () => undefined,
        rememberOrigin: () => undefined,
        registerPointsTarget: () => undefined,
        pointsGained: 0,
        pointsBump: 0,
        streakFlare: 0,
        soundOn: false,
        setSoundOn: () => undefined,
    };
}

/** Screen position of an element's centre, for `origin` on tier 1 and 3 events. */
export function originOf(element: Element | null | undefined): ScreenPoint | undefined {
    if (!element) return undefined;
    const rect = element.getBoundingClientRect();
    return { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };
}

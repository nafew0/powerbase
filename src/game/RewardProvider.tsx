import { createContext, lazy, Suspense, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import type { GameState } from './contract';
import { RewardDirector } from './director';
import { isOverlay } from './moments';
import { isSoundEnabled, onSoundSettingChange, playSound, setSoundEnabled, unlockAudio } from './sound';
import { useLessMotion } from '@/ui/motionPreference';
import type { Burst } from './layers/CoinBurst';
import type { Floater } from './layers/FloatingPoints';
import type { ToastItem } from './layers/RewardToasts';
import type { OverlayEvent, RewardEvent, ScreenPoint } from './types';

// Coins, toasts, confetti, badge screens and the podium are one file that loads
// after the page is ready, so they never slow down the first page.
const loadStage = () => import('./layers/RewardStage');
const RewardStage = lazy(loadStage);

interface RewardContextValue {
    /** Play a moment the database does not send (docs/DESIGN.md §6). */
    celebrate: (event: RewardEvent) => void;
    /** For useRewards(): what one claim turned into. */
    playRewards: (events: RewardEvent[]) => void;
    setGame: (game: GameState) => void;
    /**
     * Call when the member presses the button that will earn points (post,
     * comment). Points arrive later from the database; for 4 seconds the coins
     * fly from this spot instead of the middle of the screen.
     */
    rememberOrigin: (from: Element | ScreenPoint | null | undefined) => void;
    /** useRewards() registers its "look now" here, in case Realtime is slow or down. */
    registerSync: (sync: (() => void) | null) => void;
    /** The top-bar points pill registers itself as the coins' landing spot. */
    registerPointsTarget: (element: HTMLElement | null) => void;
    soundOn: boolean;
    setSoundOn: (on: boolean) => void;
}

interface GameContextValue {
    /** The member's own numbers; null until they are loaded. */
    game: GameState | null;
    /** Totals without the coins that still have to land, so numbers roll up with them. */
    total: number;
    thisWeek: number;
    /** Changes every time coins land, so the pill can pulse. */
    pointsBump: number;
    /** Changes when the streak grows, so the flame can flare. */
    streakFlare: number;
}

const RewardContext = createContext<RewardContextValue | null>(null);
const GameContext = createContext<GameContextValue>({ game: null, total: 0, thisWeek: 0, pointsBump: 0, streakFlare: 0 });

const TOAST_MS = 3400;
const REMEMBER_MS = 4000; // how long a remembered origin is used for incoming points
const LOOK_ANYWAY_MS = 3000; // after this, ask for the reward even without a Realtime message

function defaultOrigin(): ScreenPoint {
    return { x: window.innerWidth / 2, y: window.innerHeight * 0.6 };
}

/** True while the cursor is in a field with text, or in one that was just used. */
function isWriting(lastKeyAt: number): boolean {
    const field = document.activeElement;
    if (!(field instanceof HTMLElement)) return false;
    const text = field instanceof HTMLInputElement || field instanceof HTMLTextAreaElement ? field.value
        : field.isContentEditable ? field.textContent : null;
    return text !== null && (text !== '' || Date.now() - lastKeyAt < 1500);
}

export function RewardProvider({ children }: { children: ReactNode }) {
    const lessMotion = useLessMotion();
    const lessMotionRef = useRef(lessMotion);
    lessMotionRef.current = lessMotion;
    const targetRef = useRef<HTMLElement | null>(null);
    const nextId = useRef(1);
    const remembered = useRef<{ point: ScreenPoint; at: number } | null>(null);
    const syncRef = useRef<(() => void) | null>(null);
    const lastKeyAt = useRef(0);

    const [bursts, setBursts] = useState<Burst[]>([]);
    const [floaters, setFloaters] = useState<Floater[]>([]);
    const [toasts, setToasts] = useState<ToastItem[]>([]);
    const [overlay, setOverlay] = useState<{ id: number; event: OverlayEvent } | null>(null);
    const [game, setGame] = useState<GameState | null>(null);
    const [inFlight, setInFlight] = useState(0);
    const [pointsBump, setPointsBump] = useState(0);
    const [streakFlare, setStreakFlare] = useState(0);
    const [soundOn, setSoundOnState] = useState(isSoundEnabled);
    const [announcement, setAnnouncement] = useState('');

    // Browsers only allow sound after a tap or key press on the page.
    useEffect(() => {
        const unlock = () => unlockAudio();
        const onKey = () => { lastKeyAt.current = Date.now(); unlockAudio(); };
        window.addEventListener('pointerdown', unlock);
        window.addEventListener('keydown', onKey);
        return () => {
            window.removeEventListener('pointerdown', unlock);
            window.removeEventListener('keydown', onKey);
        };
    }, []);

    useEffect(() => onSoundSettingChange(setSoundOnState), []);

    const land = useCallback((points: number, counted: boolean) => {
        if (counted) setInFlight(value => Math.max(0, value - points));
        setPointsBump(bump => bump + 1);
    }, []);

    // Sends coins (and "+3") on their way. Without motion, or without a pill on
    // this screen, the number simply changes.
    const flyCoins = useCallback((points: number, origin: ScreenPoint, counted: boolean) => {
        const target = targetRef.current?.getBoundingClientRect();
        if (lessMotionRef.current || !target?.width) return land(points, counted);
        setBursts(current => [...current, {
            id: nextId.current++,
            from: origin,
            to: { x: target.left + 17, y: target.top + target.height / 2 },
            count: Math.min(3, Math.max(1, Math.ceil(points / 3))),
            points,
            counted,
        }]);
    }, [land]);

    const addToast = useCallback((toast: Omit<ToastItem, 'id'>) => {
        const id = nextId.current++;
        setToasts(current => [...current.slice(-2), { ...toast, id }]);
        window.setTimeout(() => setToasts(current => current.filter(item => item.id !== id)), TOAST_MS + 700 * (toast.lines?.length ?? 0));
    }, []);

    const tick = useRef({ points: 0, origin: { x: 0, y: 0 } as ScreenPoint, counted: false });
    const [director] = useState(() => new RewardDirector({
        isTyping: () => isWriting(lastKeyAt.current),
        play: event => stage.current.play(event),
        join: points => stage.current.join(points),
    }));
    const stage = useRef({ play: (_event: RewardEvent) => {}, join: (_points: number) => {} });
    stage.current = {
        play(event) {
            switch (event.tier) {
                case 1: {
                    const recent = remembered.current && Date.now() - remembered.current.at < REMEMBER_MS ? remembered.current.point : null;
                    tick.current = { points: event.points, origin: event.origin ?? recent ?? defaultOrigin(), counted: Boolean(event.counted) };
                    playSound('coin');
                    setAnnouncement(`You earned ${event.points} points`);
                    setFloaters([{ id: nextId.current++, at: tick.current.origin, text: `+${event.points}` }]);
                    flyCoins(event.points, tick.current.origin, tick.current.counted);
                    return;
                }
                case 2: {
                    playSound('streak');
                    setStreakFlare(flare => flare + 1);
                    setAnnouncement(`Day ${event.streakDay} streak`);
                    addToast({
                        icon: 'flame',
                        streakDay: event.streakDay,
                        title: 'streak',
                        detail: event.streakDay === 1 ? 'Post again tomorrow to keep it going'
                            : event.points ? `+${event.points} points for today’s post` : 'Keep posting every day',
                    });
                    return;
                }
                case 3: {
                    playSound('milestone');
                    const all = [event, ...(event.more ?? [])];
                    setAnnouncement(all.map(item => item.title).join('. '));
                    addToast({
                        icon: event.icon ?? 'star',
                        eyebrow: event.away ? 'While you were away' : undefined,
                        title: event.title,
                        detail: event.detail,
                        lines: event.more?.map(item => ({ title: item.title, detail: item.detail, icon: item.icon ?? 'star' })),
                        burst: event.origin ?? 'toast',
                    });
                    return;
                }
                default:
                    setOverlay({ id: nextId.current++, event });
            }
        },
        join(points) {
            tick.current.points += points;
            setAnnouncement(`You earned ${tick.current.points} points`);
            setFloaters([{ id: nextId.current++, at: tick.current.origin, text: `+${tick.current.points}` }]);
            flyCoins(points, tick.current.origin, tick.current.counted);
        },
    };

    // The visuals load once the page has settled; rewards wait for them.
    const [stageReady, setStageReady] = useState(false);
    const stageFailed = useRef(false);
    useEffect(() => {
        let active = true;
        const load = () => void loadStage().then(
            () => { if (active) setStageReady(true); },
            () => { stageFailed.current = true; setInFlight(0); }, // offline: no show, but the numbers are right
        );
        const idle = window.requestIdleCallback?.(load, { timeout: 1500 }) ?? window.setTimeout(load, 600);
        return () => {
            active = false;
            if (window.cancelIdleCallback) window.cancelIdleCallback(idle);
            else window.clearTimeout(idle);
        };
    }, []);
    useEffect(() => {
        if (!stageReady) return;
        director.start();
        return () => director.stop();
    }, [director, stageReady]);

    const playRewards = useCallback((events: RewardEvent[]) => {
        if (stageFailed.current) return;
        const points = events.reduce((sum, event) => sum + (event.tier === 1 && event.counted ? event.points : 0), 0);
        if (points) setInFlight(value => value + points);
        director.add(events);
    }, [director]);
    const celebrate = useCallback((event: RewardEvent) => director.add([event]), [director]);
    const closeOverlay = useCallback(() => {
        setOverlay(null);
        director.closed();
    }, [director]);

    const rememberOrigin = useCallback((from: Element | ScreenPoint | null | undefined) => {
        const point = from && 'getBoundingClientRect' in from ? originOf(from) : (from as ScreenPoint | null | undefined);
        remembered.current = point ? { point, at: Date.now() } : null;
        window.setTimeout(() => syncRef.current?.(), LOOK_ANYWAY_MS);
    }, []);
    const registerSync = useCallback((sync: (() => void) | null) => { syncRef.current = sync; }, []);
    const registerPointsTarget = useCallback((element: HTMLElement | null) => { targetRef.current = element; }, []);
    const setSoundOn = useCallback((on: boolean) => {
        setSoundEnabled(on);
        if (on) {
            unlockAudio();
            playSound('coin');
        }
    }, []);

    const rewards = useMemo<RewardContextValue>(() => ({
        celebrate, playRewards, setGame, rememberOrigin, registerSync, registerPointsTarget, soundOn, setSoundOn,
    }), [celebrate, playRewards, rememberOrigin, registerSync, registerPointsTarget, soundOn, setSoundOn]);
    const held = (game?.waiting ?? 0) + inFlight;
    const numbers = useMemo<GameContextValue>(() => ({
        game,
        total: (game?.total ?? 0) - held,
        thisWeek: (game?.this_week ?? 0) - held,
        pointsBump,
        streakFlare,
    }), [game, held, pointsBump, streakFlare]);

    return (
        <RewardContext.Provider value={rewards}>
            <GameContext.Provider value={numbers}>
                {children}
                {stageReady && (
                    <Suspense fallback={null}>
                        <RewardStage
                            bursts={bursts}
                            onLand={burst => {
                                land(burst.points, burst.counted);
                                setBursts(items => items.filter(item => item.id !== burst.id));
                            }}
                            floaters={floaters}
                            onFloaterDone={id => setFloaters(items => items.filter(item => item.id !== id))}
                            toasts={toasts}
                            overlay={overlay}
                            onCloseOverlay={closeOverlay}
                        />
                    </Suspense>
                )}
                <div className="sr-only" aria-live="polite">{overlay && isOverlay(overlay.event) ? '' : announcement}</div>
            </GameContext.Provider>
        </RewardContext.Provider>
    );
}

const OUTSIDE: RewardContextValue = {
    celebrate: () => undefined,
    playRewards: () => undefined,
    setGame: () => undefined,
    rememberOrigin: () => undefined,
    registerSync: () => undefined,
    registerPointsTarget: () => undefined,
    soundOn: false,
    setSoundOn: () => undefined,
};

/** Rewards API for screens. Outside the provider it does nothing, so components stay safe to render. */
export function useRewardContext(): RewardContextValue {
    return useContext(RewardContext) ?? OUTSIDE;
}

/** The member's own points, streak, rank and checklist. They stay right by themselves. */
export function useGame(): GameContextValue {
    return useContext(GameContext);
}

/** Screen position of an element's centre, for `origin` on tier 1 and 3 events. */
export function originOf(element: Element | null | undefined): ScreenPoint | undefined {
    if (!element) return undefined;
    const rect = element.getBoundingClientRect();
    return { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };
}

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ComponentRef, type ReactNode, type RefObject } from 'react';
import { AccessibilityInfo, Keyboard, useWindowDimensions, type View } from 'react-native';
import { useSession } from '@/session/SessionProvider';
import { rewardHaptic } from './haptics';
import { useStill } from './settings';
import type { GameState } from './shared/contract';
import { RewardDirector } from './shared/director';
import type { Milestone, OverlayEvent, RewardEvent } from './shared/types';
import type { ScreenPoint } from './shared/tables';
import { playSound, prepareSounds } from './sound';
import { FLY, Stage } from './stage/Stage';
import { lookNow, useRewards } from './useRewards';

export interface Flight { id: number; from: ScreenPoint; to: ScreenPoint; coins: number; points: number; counted: boolean }
export interface Card { id: number; icon: 'flame' | 'star' | 'tick'; day?: number; title: string; detail?: string; away?: boolean; lines?: Milestone[] }

interface Numbers {
    /** The member's own numbers; null until they are loaded. */
    game: GameState | null;
    /** Without the coins that still have to land, so the numbers roll up with them. */
    total: number;
    thisWeek: number;
    /** Changes when the streak grows, so the flame can flare. */
    flare: number;
}
interface Actions {
    /** The points pill on the screen in front, where coins land. */
    target: RefObject<ComponentRef<typeof View> | null>;
    /** Points will come from this spot: a Send or Post button that was just pressed. */
    remember: (from: ScreenPoint) => void;
    play: (events: RewardEvent[]) => void;
}

const NumbersContext = createContext<Numbers>({ game: null, total: 0, thisWeek: 0, flare: 0 });
const ActionsContext = createContext<Actions | null>(null);

const CARD_MS = 3400;
const REMEMBER_MS = 4000;
const LOOK_ANYWAY_MS = 1500; // ask for the reward even without a Realtime message

/** The member's points and streak, and every reward, once and in order (docs/DESIGN.md §7.1). */
export function GameProvider({ children }: { children: ReactNode }) {
    const { access, userId } = useSession();
    const { width, height } = useWindowDimensions();
    const still = useStill();
    const target = useRef<ComponentRef<typeof View>>(null);
    const nextId = useRef(1);
    const from = useRef<{ point: ScreenPoint; at: number } | null>(null);
    const [game, setGame] = useState<GameState | null>(null);
    const [inFlight, setInFlight] = useState(0);
    const [flare, setFlare] = useState(0);
    const [flights, setFlights] = useState<Flight[]>([]);
    const [floater, setFloater] = useState<{ id: number; at: ScreenPoint; text: string } | null>(null);
    const [cards, setCards] = useState<Card[]>([]);
    const [overlay, setOverlay] = useState<{ id: number; event: OverlayEvent } | null>(null);

    const land = (points: number, counted: boolean) => { if (counted) setInFlight(value => Math.max(0, value - points)); };
    const fly = (points: number, at: ScreenPoint, counted: boolean) => {
        if (still || !target.current) return land(points, counted);
        target.current.measureInWindow((x, y, w, h) => {
            if (!w) return land(points, counted);
            const flight: Flight = { id: nextId.current++, from: at, to: { x: x + 20, y: y + h / 2 }, coins: Math.min(5, Math.max(1, Math.ceil(points / 3))), points, counted };
            setFlights(old => [...old, flight]);
            setTimeout(() => { land(points, counted); rewardHaptic(1); }, FLY);
            setTimeout(() => setFlights(old => old.filter(item => item.id !== flight.id)), FLY + 700);
        });
    };
    const addCard = (card: Omit<Card, 'id'>) => {
        const id = nextId.current++;
        setCards(old => [...old.slice(-1), { ...card, id }]);
        setTimeout(() => setCards(old => old.filter(item => item.id !== id)), CARD_MS + 700 * (card.lines?.length ?? 0));
    };
    const say = (text: string) => AccessibilityInfo.announceForAccessibility(text);
    const show = (points: number, at: ScreenPoint) => {
        const id = nextId.current++;
        setFloater({ id, at, text: `+${points}` });
        setTimeout(() => setFloater(old => (old?.id === id ? null : old)), 1300);
    };

    const tick = useRef({ points: 0, at: { x: 0, y: 0 }, counted: false });
    const stage = useRef<{ play: (event: RewardEvent) => void; join: (points: number) => void }>({ play: () => undefined, join: () => undefined });
    stage.current = {
        play(event) {
            switch (event.tier) {
                case 1: {
                    const recent = from.current && Date.now() - from.current.at < REMEMBER_MS ? from.current.point : null;
                    tick.current = { points: event.points, at: event.origin ?? recent ?? { x: width / 2, y: height * 0.5 }, counted: Boolean(event.counted) };
                    playSound('coin');
                    rewardHaptic(1);
                    say(`You earned ${event.points} points`);
                    show(event.points, tick.current.at);
                    return fly(event.points, tick.current.at, tick.current.counted);
                }
                case 2:
                    playSound('streak');
                    rewardHaptic(2);
                    setFlare(n => n + 1);
                    say(`Day ${event.streakDay} streak`);
                    return addCard({ icon: 'flame', day: event.streakDay, title: 'streak', detail: event.streakDay === 1 ? 'Post again tomorrow to keep it going' : event.points ? `+${event.points} points for today's post` : 'Keep posting every day' });
                case 3:
                    playSound('milestone');
                    rewardHaptic(3);
                    say([event, ...(event.more ?? [])].map(item => item.title).join('. '));
                    return addCard({ icon: event.icon ?? 'star', title: event.title, detail: event.detail, away: event.away, lines: event.more });
                default:
                    setOverlay({ id: nextId.current++, event });
            }
        },
        join(points) {
            tick.current.points += points;
            show(tick.current.points, tick.current.at);
            fly(points, tick.current.at, tick.current.counted);
        },
    };
    const [director] = useState(() => new RewardDirector({
        isTyping: () => Keyboard.isVisible(),
        play: event => stage.current.play(event),
        join: points => stage.current.join(points),
    }));
    useEffect(() => { director.start(); return () => director.stop(); }, [director]);

    const play = useCallback((events: RewardEvent[]) => {
        const points = events.reduce((sum, event) => sum + (event.tier === 1 && event.counted ? event.points : 0), 0);
        if (points) setInFlight(value => value + points);
        director.add(events);
    }, [director]);
    const keep = useCallback((next: GameState | null) => { setGame(next); if (!next) { setInFlight(0); setCards([]); setOverlay(null); } }, []);
    useEffect(() => { if (access === 'member') prepareSounds(); }, [access]);
    useRewards(access === 'member' ? userId : null, play, keep);

    const actions = useMemo<Actions>(() => ({
        target,
        play,
        remember: point => { from.current = { point, at: Date.now() }; setTimeout(() => lookNow(), LOOK_ANYWAY_MS); },
    }), [play]);
    const held = (game?.waiting ?? 0) + inFlight;
    const numbers = useMemo<Numbers>(() => ({ game, total: Math.max(0, (game?.total ?? 0) - held), thisWeek: Math.max(0, (game?.this_week ?? 0) - held), flare }), [flare, game, held]);
    return (
        <ActionsContext.Provider value={actions}>
            <NumbersContext.Provider value={numbers}>
                {children}
                <Stage flights={flights} floater={floater} cards={cards} overlay={overlay} onClose={() => { setOverlay(null); director.closed(); }} />
            </NumbersContext.Provider>
        </ActionsContext.Provider>
    );
}

/** The member's own points, streak, rank and checklist. They stay right by themselves. */
export const useGame = (): Numbers => useContext(NumbersContext);
export function useGameActions(): Actions {
    const actions = useContext(ActionsContext);
    if (!actions) throw new Error('useGameActions must be used inside GameProvider');
    return actions;
}

import { useEffect } from 'react';
import { AppState } from 'react-native';
import { claimCeremony, claimRewards, readGame, weekResults } from '@/api/game';
import { supabase } from '@/api/client';
import { toCeremony, toEvents, withCeremony } from './shared/moments';
import type { GameState } from './shared/contract';
import type { RewardEvent } from './shared/types';

// The web's src/game/useRewards.ts for a phone. Realtime only says "something
// changed"; claim_rewards() then hands out each reward once, on any device.
const FIRST_CLAIM_MS = 1200; // let the screen appear before anything plays on it
const GATHER_MS = 250; // rows written together arrive together
const GATHER_MAX_MS = 900;
const STALE_MS = 60_000;
const REFRESH_MS = 10 * 60_000; // an open app still sees midnight and Monday

let look: ((wait?: number) => void) | null = null;
let holds = 0;

/** Ask for rewards and new numbers now, in case Realtime is slow or down. */
export const lookNow = (wait?: number) => look?.(wait);

/** Nothing is taken while a page covers the points pill; it waits until that page is gone. */
export function holdRewards(): () => void {
    holds += 1;
    let held = true;
    return () => { if (held) { held = false; holds -= 1; if (!holds) lookNow(); } };
}

async function takeCeremony(week: string, competes: boolean) {
    const ceremony = toCeremony(await weekResults(week), competes);
    return ceremony && (await claimCeremony(week)) ? ceremony : null;
}

/** Keeps the numbers right and plays the rewards. Used once, in GameProvider. */
export function useRewards(userId: string | null, play: (events: RewardEvent[]) => void, setGame: (game: GameState | null) => void): void {
    useEffect(() => {
        if (!userId) return setGame(null);
        let stopped = false;
        let running = false;
        let again = false;
        let missed = false;
        let readAt = 0;
        let timer: ReturnType<typeof setTimeout> | undefined;
        let since = 0;

        const run = async () => {
            timer = undefined;
            since = 0;
            // A phone in a pocket takes nothing: the screen in front of the member does.
            if (AppState.currentState !== 'active' || holds) { missed = true; return; }
            if (running) { again = true; return; }
            running = true;
            missed = false;
            try {
                const { rewards, ...game } = await claimRewards();
                if (stopped) return;
                readAt = Date.now();
                const ceremony = game.ceremony ? await takeCeremony(game.ceremony, game.competes).catch(() => null) : null;
                if (stopped) return;
                play(withCeremony(toEvents(rewards, game.steps.length), ceremony));
                setGame(game);
            } catch {
                missed = true; // offline: the next message or the next visit tries again
            } finally {
                running = false;
                if (again && !stopped) { again = false; soon(); }
            }
        };
        const soon = (wait = GATHER_MS) => {
            const now = Date.now();
            since ||= now;
            clearTimeout(timer);
            timer = setTimeout(() => void run(), Math.min(wait, Math.max(0, since + Math.max(wait, GATHER_MAX_MS) - now)));
        };

        void readGame().then(game => { if (!stopped && game && !readAt) setGame(game); }, () => undefined);
        soon(FIRST_CLAIM_MS);
        look = soon;

        const mine = { schema: 'public', filter: `user_id=eq.${userId}` };
        const changed = () => soon();
        const channel = supabase.channel(`mobile-game-${userId}`)
            .on('postgres_changes', { ...mine, event: 'INSERT', table: 'reward_inbox' }, changed)
            // Not rewards, but they change the numbers: deletions, adjustments, a lost streak.
            .on('postgres_changes', { ...mine, event: 'INSERT', table: 'point_activities' }, changed)
            .on('postgres_changes', { ...mine, event: '*', table: 'member_streaks' }, changed)
            // The database really listens only now, also after a reconnect: look once.
            .on('system', {}, (message?: { extension?: string; status?: string }) => { if (message?.extension === 'postgres_changes' && message.status === 'ok') soon(); })
            .subscribe();
        const listener = AppState.addEventListener('change', state => { if (state === 'active' && (missed || Date.now() - readAt > STALE_MS)) soon(600); });
        const refresh = setInterval(changed, REFRESH_MS);
        return () => {
            stopped = true;
            look = null;
            clearTimeout(timer);
            clearInterval(refresh);
            listener.remove();
            void supabase.removeChannel(channel);
        };
    }, [play, setGame, userId]);
}

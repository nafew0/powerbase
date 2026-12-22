import { useEffect } from 'react';
import { supabase } from '@/services/supabase';
import { useRewardContext } from './RewardProvider';
import { toCeremony, toEvents, withCeremony } from './moments';
import type { GameState, WaitingReward, WeeklyResultRow } from './contract';

// How rewards reach the screen (docs/REWARD_CONTRACT.md §8). Realtime only says
// "something changed". The screen then takes what waits with claim_rewards(), which
// hands out each reward once, together with the totals of the same moment.

const FIRST_CLAIM_MS = 1200; // let the page appear before anything plays on it
const GATHER_MS = 250; // rows written together arrive together
const GATHER_MAX_MS = 900;
const STALE_MS = 60_000; // coming back to the tab after this long reads everything again
const REFRESH_MS = 10 * 60_000; // a tab left open still sees midnight and Monday

async function readGame(): Promise<GameState | null> {
    const { data, error } = await supabase.rpc('my_game');
    if (error) throw error;
    return data as unknown as GameState | null;
}

async function claim(): Promise<GameState & { rewards: WaitingReward[] }> {
    const { data, error } = await supabase.rpc('claim_rewards');
    if (error) throw error;
    return data as unknown as GameState & { rewards: WaitingReward[] };
}

/** The results of a closed week, if this is the first screen to ask for them. */
async function claimCeremony(week: string, competes: boolean) {
    const { data, error } = await supabase.rpc('weekly_results', { week_start: week });
    const ceremony = error ? null : toCeremony(data as WeeklyResultRow[], competes);
    if (!ceremony) return null;
    const first = await supabase.rpc('claim_ceremony', { p_week: week });
    return first.data === true ? ceremony : null;
}

/** Keeps the member's numbers right and plays their rewards. Used once, in MainLayout. */
export function useRewards(userId: string | undefined): void {
    const { playRewards, setGame, registerSync } = useRewardContext();

    useEffect(() => {
        if (!userId) return;
        let stopped = false;
        let running = false;
        let again = false;
        let missed = false;
        let readAt = 0;
        let timer: number | undefined;
        let gatheringSince = 0;

        const run = async () => {
            timer = undefined;
            gatheringSince = 0;
            // A hidden tab takes nothing: the tab or phone in front of the member does.
            if (document.visibilityState !== 'visible') { missed = true; return; }
            if (running) { again = true; return; }
            running = true;
            missed = false;
            try {
                const { rewards, ...game } = await claim();
                if (stopped) return;
                readAt = Date.now();
                const ceremony = game.ceremony ? await claimCeremony(game.ceremony, game.competes) : null;
                if (stopped) return;
                playRewards(withCeremony(toEvents(rewards, game.steps.length), ceremony));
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
            gatheringSince ||= now;
            window.clearTimeout(timer);
            timer = window.setTimeout(run, Math.min(wait, Math.max(0, gatheringSince + Math.max(wait, GATHER_MAX_MS) - now)));
        };

        void readGame().then(game => { if (!stopped && game && !readAt) setGame(game); }, () => undefined);
        soon(FIRST_CLAIM_MS);

        const mine = { schema: 'public', filter: `user_id=eq.${userId}` };
        const changed = () => soon();
        const channel = supabase
            .channel(`game-${userId}`)
            .on('postgres_changes', { ...mine, event: 'INSERT', table: 'reward_inbox' }, changed)
            // Not rewards, but they change the numbers: deletions, adjustments, a lost streak.
            .on('postgres_changes', { ...mine, event: 'INSERT', table: 'point_activities' }, changed)
            .on('postgres_changes', { ...mine, event: '*', table: 'member_streaks' }, changed)
            // "Subscribed" comes seconds before the database really listens for us. This
            // message says it does, also after a reconnect: look once for what was missed.
            .on('system', {}, (message?: { extension?: string; status?: string }) => {
                if (message?.extension === 'postgres_changes' && message.status === 'ok') soon();
            })
            .subscribe();

        const onVisible = () => {
            if (document.visibilityState === 'visible' && (missed || Date.now() - readAt > STALE_MS)) soon();
        };
        document.addEventListener('visibilitychange', onVisible);
        window.addEventListener('online', changed);
        const refresh = window.setInterval(changed, REFRESH_MS);
        registerSync(changed);

        return () => {
            stopped = true;
            window.clearTimeout(timer);
            window.clearInterval(refresh);
            document.removeEventListener('visibilitychange', onVisible);
            window.removeEventListener('online', changed);
            registerSync(null);
            void supabase.removeChannel(channel);
        };
    }, [userId, playRewards, setGame, registerSync]);
}

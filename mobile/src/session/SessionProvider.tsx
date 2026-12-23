import { forgetBoards } from '@/features/leaderboard/useBoard';
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { AppState } from 'react-native';
import { supabase } from '@/api/client';
import { setOnline } from '@/api/chat';
import { saved } from '@/api/feed';
import { forgetDevice } from '@/api/push';
import { queryClient } from '@/api/query';
import { forgetFiles } from '@/features/learn/openFile';
import { forgetPhotos } from '@/ui/Photo';
import { loadMembership, mustUpdate, type Membership } from '@/api/membership';

interface Session extends Membership {
    userId: string | null;
    /** Just moved from waiting (or the invite welcome) to member. */
    justJoined: boolean;
    clearJustJoined: () => void;
    refresh: () => Promise<void>;
    signOut: () => Promise<void>;
}

const SessionContext = createContext<Session | null>(null);
const FIRST_ANSWER_MS = 10_000;
const EMPTY: Membership = { access: 'loading', me: null, application: null };

export function SessionProvider({ children }: { children: ReactNode }) {
    const [state, setState] = useState<Membership>(EMPTY);
    const [userId, setUserId] = useState<string | null>(null);
    const [justJoined, setJustJoined] = useState(false);
    const current = useRef<string | null>(null);
    const access = useRef(EMPTY.access);
    const known = useRef(false);

    const apply = useCallback((next: Membership) => {
        if (next.access === 'member' && ['waiting', 'welcome', 'form'].includes(access.current)) setJustJoined(true);
        access.current = next.access;
        setState(next);
    }, []);

    const load = useCallback(async (id: string | null) => {
        current.current = id;
        setUserId(id);
        // Both at once, and an answer about the version that takes long does not hold up the start.
        const old = Promise.race([mustUpdate().catch(() => false), new Promise<false>(resolve => setTimeout(() => resolve(false), 4000))]);
        const membership = id ? loadMembership(id) : null;
        membership?.catch(() => undefined);
        if (await old) return apply({ ...EMPTY, access: 'update' });
        if (!membership) return apply({ ...EMPTY, access: 'signedOut' });
        try {
            const next = await membership;
            if (current.current === id) apply(next);
        } catch {
            // Keep what is on screen when a refresh fails; only a first load needs the message.
            if (current.current === id && ['loading', 'offline', 'signedOut'].includes(access.current)) apply({ ...EMPTY, access: 'offline' });
        }
    }, [apply]);

    useEffect(() => {
        const { data } = supabase.auth.onAuthStateChange((event, session) => {
            const id = session?.user.id ?? null;
            known.current = true;
            if (event === 'TOKEN_REFRESHED' || (event !== 'INITIAL_SESSION' && event !== 'MFA_CHALLENGE_VERIFIED' && id === current.current)) return;
            // Supabase holds a lock during this callback, so its own calls must wait a tick.
            setTimeout(() => void load(id), 0);
        });
        // Say so when nothing answers. The start goes on behind that page and replaces it.
        const slow = setTimeout(() => { if (access.current === 'loading') apply({ ...EMPTY, access: 'offline' }); }, FIRST_ANSWER_MS);
        return () => { clearTimeout(slow); data.subscription.unsubscribe(); };
    }, [apply, load]);

    // Before the phone knows who is signed in there is nothing to load again: the first try still runs.
    const refresh = useCallback(() => (known.current ? load(current.current) : new Promise<void>(resolve => setTimeout(resolve, 2000))), [load]);

    // An approval, a ban or a new minimum version shows as soon as the app is opened again.
    useEffect(() => {
        const listener = AppState.addEventListener('change', next => {
            if (next === 'active' && access.current !== 'loading') void refresh();
        });
        return () => listener.remove();
    }, [refresh]);

    const value = useMemo<Session>(() => ({
        ...state,
        userId,
        justJoined,
        clearJustJoined: () => setJustJoined(false),
        refresh,
        signOut: async () => {
            setJustJoined(false);
            // While still signed in: stop this phone's notifications and the online dot.
            const wait = new Promise(resolve => setTimeout(resolve, 3000));
            await Promise.race([wait, Promise.allSettled([forgetDevice(), ...(current.current && access.current === 'member' ? [setOnline(current.current, false)] : [])])]);
            const { error } = await supabase.auth.signOut({ scope: 'local' });
            // Nothing from this account stays for the next person on this phone.
            queryClient.clear();
            forgetFiles();
            forgetBoards();
            await Promise.all([saved.clear(), forgetPhotos()]).catch(() => undefined);
            if (error) await load(null);
        },
    }), [state, userId, justJoined, refresh, load]);

    return <SessionContext.Provider value={value}>{children}</SessionContext.Provider>;
}

export function useSession(): Session {
    const session = useContext(SessionContext);
    if (!session) throw new Error('useSession must be used inside SessionProvider');
    return session;
}

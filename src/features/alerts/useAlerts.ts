import { useCallback, useEffect, useId, useRef, useState } from 'react';
import { supabase } from '@/services/supabase';
import type { AlertRowData } from './kinds';

const PAGE = 30;
// Chat has its own icon with its own count, so a message is not listed twice.
const CHAT = 'new_message';
// Every list on the screen hears a change made in another one at once.
const CHANGED = 'powerbase:alerts-changed';
const changed = () => window.dispatchEvent(new Event(CHANGED));

export async function getUnreadAlertCount(userId: string) {
    const { count, error } = await supabase.from('notifications').select('id', { count: 'exact', head: true }).eq('user_id', userId).eq('is_read', false).neq('type', CHAT);
    if (error) throw error;
    return count ?? 0;
}

/** Calls `onChange` when an alert arrives, is read or disappears. */
function useAlertChanges(userId: string | undefined, active: boolean, onChange: () => void) {
    const id = useId();
    const latest = useRef(onChange);
    latest.current = onChange;
    useEffect(() => {
        if (!userId || !active) return;
        let timer: number | undefined;
        const soon = () => { window.clearTimeout(timer); timer = window.setTimeout(() => latest.current(), 150); };
        const channel = supabase.channel(`alerts-${userId}-${id}`)
            .on('postgres_changes', { event: '*', schema: 'public', table: 'notifications', filter: `user_id=eq.${userId}` }, soon).subscribe();
        window.addEventListener(CHANGED, soon);
        return () => { window.clearTimeout(timer); window.removeEventListener(CHANGED, soon); void supabase.removeChannel(channel); };
    }, [userId, active, id]);
}

/** One member's alerts, live. The page and the bell both use it. */
export function useAlerts(userId: string | undefined, active = true) {
    const [alerts, setAlerts] = useState<AlertRowData[]>();
    const [unread, setUnread] = useState(0);
    const [more, setMore] = useState(false);
    const [failed, setFailed] = useState(false);
    const size = useRef(PAGE);
    const request = useRef(0);

    const load = useCallback(async () => {
        if (!userId) return;
        const mine = ++request.current;
        try {
            const [{ data, error }, count] = await Promise.all([
                supabase.from('notifications').select('id, type, title, message, link, source_id, is_read, created_at').eq('user_id', userId).neq('type', CHAT)
                    .order('created_at', { ascending: false }).order('id').range(0, size.current),
                getUnreadAlertCount(userId),
            ]);
            if (mine !== request.current) return;
            if (error) throw error;
            setAlerts(data.slice(0, size.current));
            setMore(data.length > size.current);
            setUnread(count);
            setFailed(false);
        } catch { if (mine === request.current) setFailed(true); }
    }, [userId]);
    useEffect(() => {
        if (!active) return;
        size.current = PAGE;
        void load();
    }, [active, load]);
    useAlertChanges(userId, active, () => void load());

    const loadMore = useCallback(() => { size.current += PAGE; return load(); }, [load]);
    const markRead = useCallback(async (alert: AlertRowData) => {
        if (alert.is_read) return;
        setAlerts(rows => rows?.map(row => row.id === alert.id ? { ...row, is_read: true } : row));
        setUnread(count => Math.max(0, count - 1));
        await supabase.from('notifications').update({ is_read: true }).eq('id', alert.id);
        changed();
    }, []);
    const markAllRead = useCallback(async () => {
        if (!userId) return;
        const { error } = await supabase.from('notifications').update({ is_read: true }).eq('user_id', userId).eq('is_read', false).neq('type', CHAT);
        if (error) setFailed(true);
        changed();
    }, [userId]);
    return { alerts, unread, more, failed, reload: load, loadMore, markRead, markAllRead };
}

/** The number on the tab. */
export function useUnreadAlerts(userId: string | undefined) {
    const [count, setCount] = useState(0);
    const load = useCallback(() => { if (userId) getUnreadAlertCount(userId).then(setCount, () => undefined); }, [userId]);
    useEffect(load, [load]);
    useAlertChanges(userId, true, load);
    return count;
}

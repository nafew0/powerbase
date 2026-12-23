import { useEffect, type ReactNode } from 'react';
import { AppState, Platform } from 'react-native';
import * as Notifications from 'expo-notifications';
import { router } from 'expo-router';
import { useQuery } from '@tanstack/react-query';
import { myUnread, setOnline } from '@/api/chat';
import { supabase } from '@/api/client';
import { registerDevice } from '@/api/push';
import { queryClient } from '@/api/query';
import { useSession } from '@/session/SessionProvider';
import { screenFor } from './links';

const HEARTBEAT = 60_000; // the web's rhythm
const refresh = (...keys: unknown[][]) => keys.forEach(queryKey => void queryClient.invalidateQueries({ queryKey }));

/** The chat on screen, so its own messages do not also show as a banner. */
let openChat: string | null = null;
export const setOpenChat = (id: string | null) => { openChat = id; };

if (Platform.OS !== 'web') {
    Notifications.setNotificationHandler({
        handleNotification: async notification => {
            const show = !openChat || notification.request.content.data?.link !== `/messages/${openChat}`;
            return { shouldShowBanner: show, shouldShowList: show, shouldPlaySound: show, shouldSetBadge: true };
        },
    });
}

/** Unread chats and alerts, for the top bar, the tab bar and the app icon. */
export function useUnread() {
    const { access, userId } = useSession();
    const { data } = useQuery({ queryKey: ['unread', userId], queryFn: myUnread, enabled: access === 'member' && Boolean(userId), staleTime: 0 });
    return data ?? { messages: 0, alerts: 0 };
}

/** Live chats and alerts, the online dot, and what happens when a push is tapped. */
export function InboxProvider({ children }: { children: ReactNode }) {
    const { access, userId } = useSession();
    const member = access === 'member';
    const unread = useUnread();

    useEffect(() => {
        if (!member || !userId) return;
        const message = (payload: { new: object; old: object }) => {
            const row = { ...payload.old, ...payload.new } as { sender_id?: string; recipient_id?: string };
            const other = row.sender_id === userId ? row.recipient_id : row.sender_id;
            refresh(['unread'], ['conversations'], other ? ['chat', other] : ['chat']);
        };
        const channel = supabase.channel(`mobile-inbox-${userId}`)
            .on('postgres_changes', { event: '*', schema: 'public', table: 'messages', filter: `recipient_id=eq.${userId}` }, message)
            .on('postgres_changes', { event: '*', schema: 'public', table: 'messages', filter: `sender_id=eq.${userId}` }, message)
            .on('postgres_changes', { event: '*', schema: 'public', table: 'notifications', filter: `user_id=eq.${userId}` }, ({ new: row }) => refresh(['unread'], ['alerts'], ...(String((row as { type?: string }).type).startsWith('request_') ? [['requests']] : [])))
            .subscribe();

        const here = () => { if (AppState.currentState === 'active') void setOnline(userId, true).catch(() => undefined); };
        here();
        const timer = setInterval(here, HEARTBEAT);
        const listener = AppState.addEventListener('change', state => {
            if (state === 'background') return void setOnline(userId, false).catch(() => undefined);
            // The live connection sleeps with the app, so catch up on return.
            if (state === 'active') { here(); refresh(['unread'], ['conversations'], ['chat'], ['alerts'], ['requests']); }
        });
        return () => { clearInterval(timer); listener.remove(); void supabase.removeChannel(channel); };
    }, [member, userId]);

    // People waiting for approval get their answer as a push too.
    useEffect(() => {
        if (userId && (member || access === 'waiting')) registerDevice().catch(error => { if (__DEV__) console.warn('Phone notifications', error); });
    }, [access, member, userId]);

    const count = unread.messages + unread.alerts;
    useEffect(() => { if (member && Platform.OS !== 'web') void Notifications.setBadgeCountAsync(count).catch(() => false); }, [count, member]);

    return <>{children}{Platform.OS !== 'web' && <PushTaps />}</>;
}

/** Opens what a tapped push is about, also when the tap started the app. */
function PushTaps() {
    const { access } = useSession();
    const response = Notifications.useLastNotificationResponse();
    useEffect(() => {
        if (!response || access !== 'member') return;
        void Notifications.clearLastNotificationResponseAsync().catch(() => undefined);
        const screen = screenFor(response.notification.request.content.data?.link as string | undefined);
        // Let the tabs mount first, so Back leads to them.
        if (screen && screen !== '/') setTimeout(() => router.push(screen as never), 50);
    }, [access, response]);
    return null;
}

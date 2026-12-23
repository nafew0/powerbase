import { useMemo } from 'react';
import { ActivityIndicator, Pressable, RefreshControl, SectionList, StyleSheet, View } from 'react-native';
import { router } from 'expo-router';
import { useInfiniteQuery, type InfiniteData } from '@tanstack/react-query';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ALERT_PAGE, alertPage, markAlertRead, markAlertsRead, type Alert } from '@/api/alerts';
import { queryClient } from '@/api/query';
import { dayName } from '@/features/inbox/days';
import { useUnread } from '@/features/inbox/InboxProvider';
import { screenFor } from '@/features/inbox/links';
import { ago } from '@/lib/time';
import { toPlain } from '@/lib/html';
import { useSession } from '@/session/SessionProvider';
import { FONT } from '@/theme/fonts';
import { useTheme } from '@/theme/ThemeProvider';
import { HONEST } from '@/theme/tokens';
import { Button } from '@/ui/Button';
import { useTabBarSpace } from '@/ui/HorizonTabBar';
import { AtSign, Bell, CalendarDays, Flag, Flame, HandHelping, Heart, Megaphone, MessageCircle, Settings, ShieldAlert, Sparkles, Trophy, UserPlus, type LucideIcon } from '@/ui/icons';
import { IconButton } from '@/ui/IconButton';
import { Sky } from '@/ui/Sky';
import { Txt } from '@/ui/Txt';
import { usePull } from '@/ui/usePull';

const ICONS: Record<string, LucideIcon> = {
    request_routed: HandHelping, request_open: HandHelping, request_interest: HandHelping, request_recommendation: HandHelping, request_follow_up: HandHelping,
    streak_reminder: Flame, week_one: Trophy, announcement: Megaphone, moderation_notice: ShieldAlert, content_report: Flag,
    new_comment: MessageCircle, comment_reply: MessageCircle, mention: AtSign, new_reaction: Heart, new_follower: UserPlus,
    event_reminder: CalendarDays, application_decision: Sparkles,
};
type Pages = InfiniteData<Alert[], string | undefined>;
const KEY = ['alerts'];
const setRead = (which: (alert: Alert) => boolean) => queryClient.setQueryData<Pages>(KEY, data => data && { ...data, pages: data.pages.map(page => page.map(alert => (which(alert) ? { ...alert, is_read: true } : alert))) });
const settle = () => { for (const key of [KEY, ['unread']]) void queryClient.invalidateQueries({ queryKey: key }); };

export default function AlertsScreen() {
    const { userId } = useSession();
    const { colors } = useTheme();
    const { top } = useSafeAreaInsets();
    const space = useTabBarSpace();
    const { alerts: unread } = useUnread();
    const query = useInfiniteQuery({
        queryKey: KEY,
        queryFn: ({ pageParam }) => alertPage(userId!, pageParam),
        initialPageParam: undefined as string | undefined,
        getNextPageParam: last => (last.length >= ALERT_PAGE ? last[last.length - 1].created_at : undefined),
        enabled: Boolean(userId),
        staleTime: 0,
    });
    const pull = usePull(query.refetch);
    const sections = useMemo(() => {
        const days: { title: string; data: Alert[] }[] = [];
        for (const alert of query.data?.pages.flat() ?? []) {
            const title = dayName(alert.created_at);
            const day = days[days.length - 1];
            if (day?.title === title) day.data.push(alert); else days.push({ title, data: [alert] });
        }
        return days;
    }, [query.data]);

    const open = (alert: Alert) => {
        if (!alert.is_read) { setRead(item => item.id === alert.id); void markAlertRead(alert.id).catch(() => undefined).then(settle); }
        const screen = screenFor(alert.link);
        if (screen) router.push(screen as never);
    };
    const readAll = () => { if (!userId) return; setRead(() => true); void markAlertsRead(userId).catch(() => undefined).then(settle); };

    return (
        <View style={{ flex: 1, backgroundColor: colors.bg }}>
            <Sky strength={0.5} seed={101} />
            <View style={[styles.header, { paddingTop: top + 12 }]}>
                <Txt v="title" accessibilityRole="header" style={{ flex: 1 }}>Alerts</Txt>
                {unread > 0 && <Pressable accessibilityRole="button" onPress={readAll} style={styles.all}><Txt v="small" color="accentText" style={{ fontFamily: FONT.medium }}>Mark all read</Txt></Pressable>}
                <IconButton icon={Settings} size={21} label="Notification settings" color={colors.muted} onPress={() => router.push('/alert-settings')} />
            </View>
            <SectionList
                sections={sections}
                keyExtractor={alert => alert.id}
                stickySectionHeadersEnabled={false}
                contentContainerStyle={{ paddingBottom: space + 20 }}
                refreshControl={<RefreshControl {...pull} tintColor={colors.accent} />}
                onEndReached={() => { if (query.hasNextPage && !query.isFetchingNextPage) void query.fetchNextPage(); }}
                renderSectionHeader={({ section }) => <Txt v="small" color="muted" accessibilityRole="header" style={styles.day}>{section.title}</Txt>}
                ListEmptyComponent={query.isPending ? <ActivityIndicator color={colors.accent} style={{ margin: 32 }} /> : (
                    <View style={{ gap: 16, padding: 32 }}>
                        <Txt color="muted" style={{ textAlign: 'center' }}>{query.isError ? 'Your alerts could not be loaded. Check your connection.' : 'Nothing yet. Replies, reactions and news about your requests show up here.'}</Txt>
                        {query.isError && <Button title="Try again" kind="secondary" onPress={() => void query.refetch()} />}
                    </View>
                )}
                renderItem={({ item }) => {
                    const Icon = ICONS[item.type] ?? Bell;
                    const text = item.message ? toPlain(item.message) : '';
                    return (
                        <Pressable accessibilityRole="button" accessibilityLabel={`${item.is_read ? '' : 'Unread. '}${item.title}. ${text} ${ago(item.created_at)}`} onPress={() => open(item)} style={({ pressed }) => [styles.row, { opacity: pressed ? 0.6 : 1 }]}>
                            <View style={[styles.icon, { backgroundColor: colors.surface, borderColor: item.is_read ? colors.border : `${HONEST.gold}8c` }]}><Icon size={21} strokeWidth={1.7} color={item.is_read ? colors.muted : colors.accentText} /></View>
                            <View style={{ flex: 1, gap: 2 }}>
                                <Txt style={{ fontFamily: item.is_read ? FONT.body : FONT.bold }}>{item.title}</Txt>
                                <Txt v="small" color="muted" numberOfLines={2}>{text ? `${text}\n` : ''}{ago(item.created_at)}</Txt>
                            </View>
                            {!item.is_read && <View style={styles.dot} />}
                        </Pressable>
                    );
                }}
            />
        </View>
    );
}

const styles = StyleSheet.create({
    header: { flexDirection: 'row', alignItems: 'center', gap: 4, minHeight: 56, paddingLeft: 20, paddingRight: 8, paddingBottom: 6 },
    all: { minHeight: 44, justifyContent: 'center', paddingHorizontal: 8 },
    day: { fontFamily: FONT.medium, paddingHorizontal: 20, paddingTop: 16, paddingBottom: 2 },
    row: { flexDirection: 'row', alignItems: 'flex-start', gap: 14, paddingHorizontal: 20, paddingVertical: 12 },
    icon: { width: 48, height: 48, borderRadius: 24, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
    dot: { width: 9, height: 9, borderRadius: 5, marginTop: 7, backgroundColor: HONEST.nebulaRose },
});

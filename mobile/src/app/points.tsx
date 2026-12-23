import { useMemo, useState } from 'react';
import { ActivityIndicator, FlatList, RefreshControl, StyleSheet, View } from 'react-native';
import { useInfiniteQuery } from '@tanstack/react-query';
import Animated, { ZoomIn } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { HISTORY_PAGE, pointHistory } from '@/api/game';
import { ReportSheet, Reports } from '@/features/me/ReportSheet';
import { lastSevenDays } from '@/features/me/words';
import { useGame } from '@/game/GameProvider';
import { useStill } from '@/game/settings';
import { easternTime, signed } from '@/game/shared/format';
import { byDay, historyLine, mergeRows, type Activity, type LineKind } from '@/game/shared/history';
import { useSession } from '@/session/SessionProvider';
import { FONT } from '@/theme/fonts';
import { useTheme } from '@/theme/ThemeProvider';
import { Button } from '@/ui/Button';
import { Coin } from '@/ui/Coin';
import { Flame, HandHeart, MessageCircle, PenLine, RotateCcw, Sparkles, Star, Undo2, type LucideIcon } from '@/ui/icons';
import { Sky } from '@/ui/Sky';
import { TopBar } from '@/ui/TopBar';
import { Txt } from '@/ui/Txt';
import { usePull } from '@/ui/usePull';

const ICON: Record<LineKind, LucideIcon> = { post: PenLine, comment: MessageCircle, streak: Flame, bonus: Sparkles, team: HandHeart, back: Undo2, restored: RotateCcw, other: Star };

/** Seven coins, each as big as its day. */
function Week({ days }: { days: ReturnType<typeof lastSevenDays> }) {
    const still = useStill();
    const most = Math.max(20, ...days.map(day => day.points));
    return (
        <View style={styles.week}>
            {days.map((day, i) => (
                <View key={day.key} accessible accessibilityLabel={`${day.label}, ${day.points} points`} style={{ flex: 1, alignItems: 'center', gap: 8 }}>
                    <Txt v="small" color="accentText" maxFontSizeMultiplier={1.2} style={{ fontFamily: FONT.bold, fontVariant: ['tabular-nums'] }}>{day.points}</Txt>
                    <Animated.View entering={still ? undefined : ZoomIn.delay(i * 70).springify().damping(13)} style={{ opacity: day.points ? 1 : 0.25 }}><Coin size={12 + (day.points / most) * 32} /></Animated.View>
                    <Txt v="small" color="muted" maxFontSizeMultiplier={1.2} style={{ fontSize: 12 }}>{day.label}</Txt>
                </View>
            ))}
        </View>
    );
}

function Line({ row }: { row: Activity }) {
    const { colors } = useTheme();
    const { title, note, kind } = historyLine(row);
    const Icon = ICON[kind];
    const up = row.points > 0;
    return (
        <View accessible style={[styles.line, { borderColor: colors.border }]}>
            <Icon size={19} strokeWidth={1.7} color={up ? colors.accentText : colors.muted} />
            <View style={{ flex: 1 }}><Txt>{title}</Txt><Txt v="small" color="muted">{[note, easternTime(row.created_at ?? '').split(/, | at /).pop()].filter(Boolean).join(', ')}</Txt></View>
            <Txt v="strong" color={up ? 'accentText' : 'muted'} style={{ fontVariant: ['tabular-nums'] }}>{signed(row.points)}</Txt>
        </View>
    );
}

export default function Points() {
    const { userId } = useSession();
    const { game } = useGame();
    const { colors } = useTheme();
    const { bottom } = useSafeAreaInsets();
    const [asking, setAsking] = useState(false);
    // A change in the total reads the list again, so new points appear by themselves.
    const history = useInfiniteQuery({
        queryKey: ['history', userId, game?.total ?? 0],
        queryFn: ({ pageParam }) => pointHistory(userId!, pageParam),
        initialPageParam: 0,
        getNextPageParam: (last, pages) => (last.length < HISTORY_PAGE ? undefined : pages.length * HISTORY_PAGE),
        enabled: Boolean(userId),
        placeholderData: old => old,
    });
    const pull = usePull(history.refetch);
    const rows = useMemo(() => (history.data?.pages ?? []).reduce<Activity[]>((all, page) => mergeRows(page, all), []), [history.data]);
    const days = useMemo(() => byDay(rows), [rows]);
    const week = useMemo(() => lastSevenDays(rows), [rows]);
    const total = week.reduce((sum, day) => sum + day.points, 0);
    if (!userId) return null;
    return (
        <View style={{ flex: 1, backgroundColor: colors.bg }}>
            <Sky strength={0.5} seed={151} />
            <TopBar title="Point history" />
            <FlatList
                data={days}
                keyExtractor={day => day.day}
                refreshControl={<RefreshControl {...pull} tintColor={colors.accent} />}
                contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: bottom + 40 }}
                onEndReachedThreshold={0.6}
                onEndReached={() => { if (history.hasNextPage && !history.isFetchingNextPage) void history.fetchNextPage(); }}
                ListHeaderComponent={rows.length ? <View><Txt v="title" accessibilityRole="header">{total} {total === 1 ? 'point' : 'points'} in seven days</Txt><Week days={week} /></View> : undefined}
                ListEmptyComponent={history.isPending ? <ActivityIndicator color={colors.accent} style={{ margin: 60 }} /> : history.isError ? (
                    <View style={{ gap: 16, paddingVertical: 48 }}><Txt color="muted" style={{ textAlign: 'center' }}>Your history could not be loaded. Check your connection.</Txt><Button title="Try again" kind="secondary" onPress={() => void history.refetch()} /></View>
                ) : <Txt color="muted" style={{ textAlign: 'center', paddingVertical: 60 }}>Nothing here yet. A post earns 5 points, a comment 3.</Txt>}
                renderItem={({ item }) => (
                    <View style={{ paddingTop: 26 }}>
                        <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}><Txt v="strong" accessibilityRole="header">{item.label}</Txt><Txt v="strong" color="accentText" style={{ fontVariant: ['tabular-nums'] }}>{signed(item.total)}</Txt></View>
                        {item.rows.map(row => <Line key={row.id} row={row} />)}
                    </View>
                )}
                ListFooterComponent={history.isPending ? undefined : (
                    <View style={{ marginTop: 28 }}>
                        {history.isFetchingNextPage && <ActivityIndicator color={colors.accent} style={{ marginBottom: 20 }} />}
                        <Button title="My points look wrong" kind="secondary" onPress={() => setAsking(true)} />
                        <Txt v="small" color="muted" style={{ marginTop: 14, textAlign: 'center' }}>Times are New York time. That is the day points are counted by.</Txt>
                        <Reports userId={userId} />
                    </View>
                )}
            />
            <ReportSheet open={asking} onClose={() => setAsking(false)} userId={userId} />
        </View>
    );
}

const styles = StyleSheet.create({
    week: { flexDirection: 'row', alignItems: 'flex-end', marginTop: 22, minHeight: 104 },
    line: { flexDirection: 'row', alignItems: 'center', gap: 14, minHeight: 60, paddingVertical: 9, borderBottomWidth: StyleSheet.hairlineWidth },
});

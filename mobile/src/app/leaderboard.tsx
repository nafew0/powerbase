import { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import Animated, { Easing, LinearTransition, useAnimatedStyle, useSharedValue, withDelay, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { weekResults, type Period } from '@/api/game';
import { useBoard } from '@/features/leaderboard/useBoard';
import { useGame, useGameActions } from '@/game/GameProvider';
import { tap } from '@/game/haptics';
import { useStill } from '@/game/settings';
import { nextPlace, timeLeft } from '@/game/shared/board';
import type { BoardRow } from '@/game/shared/contract';
import { toCeremony } from '@/game/shared/moments';
import { FONT } from '@/theme/fonts';
import { useTheme } from '@/theme/ThemeProvider';
import { EASE_OUT, HONEST } from '@/theme/tokens';
import { Avatar } from '@/ui/Avatar';
import { Badge } from '@/ui/Badge';
import { Button } from '@/ui/Button';
import { CountUp } from '@/ui/CountUp';
import { Sky } from '@/ui/Sky';
import { Tabs } from '@/ui/Tabs';
import { TopBar } from '@/ui/TopBar';
import { Txt } from '@/ui/Txt';
import { usePull } from '@/ui/usePull';

const VIEWS = ['This week', 'All time'] as const;
const SLIDE = LinearTransition.duration(420).easing(Easing.bezier(...EASE_OUT));
const STAND: Record<number, { height: number; face: number }> = { 1: { height: 132, face: 84 }, 2: { height: 88, face: 64 }, 3: { height: 62, face: 58 } };
const open = (row: BoardRow) => { tap(); router.push(`/member/${row.user_id}`); };

/** The place now against midnight in New York, or the move just made. */
function Change({ row, moved }: { row: BoardRow; moved?: number }) {
    const { colors } = useTheme();
    const places = moved || (row.previous_rank === null ? 0 : row.previous_rank - row.rank);
    if (!places) return row.previous_rank === null ? <Txt v="small" color="faint" style={styles.change}>new</Txt> : null;
    return (
        <View accessible accessibilityLabel={`${places > 0 ? 'Up' : 'Down'} ${Math.abs(places)}${moved ? ' just now' : ' today'}`} style={[styles.moved, moved ? { backgroundColor: places > 0 ? colors.accent : colors.raised } : null]}>
            <Txt v="small" style={{ fontFamily: FONT.bold, fontSize: 12, lineHeight: 16, color: moved ? (places > 0 ? colors.onAccent : colors.text) : places > 0 ? colors.good : colors.muted }}>{places > 0 ? '▲' : '▼'} {Math.abs(places)}</Txt>
        </View>
    );
}

function Stand({ place, row, moved }: { place: number; row?: BoardRow; moved?: number }) {
    const { colors } = useTheme();
    const still = useStill();
    const { height, face } = STAND[place];
    const grown = useSharedValue(still ? 1 : 0);
    useEffect(() => { if (!still) grown.value = withDelay(place === 1 ? 300 : place === 2 ? 150 : 0, withTiming(1, { duration: 700, easing: Easing.bezier(...EASE_OUT) })); }, [grown, place, still]);
    const stand = useAnimatedStyle(() => ({ height: height * grown.value }));
    return (
        <View style={{ flex: 1, alignItems: 'center', justifyContent: 'flex-end' }}>
            {row ? (
                <Animated.View key={row.user_id} layout={still ? undefined : SLIDE} style={{ alignItems: 'center', width: '100%' }}>
                    <Pressable accessibilityRole="button" accessibilityLabel={`Number ${place}: ${row.is_me ? 'you' : row.display_name}, ${row.points} points`} onPress={() => open(row)} style={{ alignItems: 'center', width: '100%', paddingBottom: 10 }}>
                        <Avatar name={row.display_name} url={row.avatar_url} size={face} ring={place === 1 ? 'gold' : 'silver'} />
                        <Txt v="strong" numberOfLines={1} style={{ fontSize: 14, marginTop: 8 }}>{row.is_me ? 'You' : row.display_name.split(' ')[0]}</Txt>
                        <CountUp value={row.points} color="accentText" style={{ fontFamily: FONT.bold, fontVariant: ['tabular-nums'] }} />
                        <Change row={row} moved={moved} />
                    </Pressable>
                </Animated.View>
            ) : <View style={{ alignItems: 'center', gap: 8, paddingBottom: 12 }}><View style={{ width: face, height: face, borderRadius: face, borderWidth: 1.5, borderStyle: 'dashed', borderColor: colors.faint }} /><Txt v="small" color="muted" style={{ textAlign: 'center' }}>Open</Txt></View>}
            <Animated.View style={[styles.stand, stand]}>
                <LinearGradient colors={place === 1 ? [`${HONEST.gold}b3`, `${HONEST.nebulaDeep}4d`] : [`${HONEST.silver}66`, `${HONEST.nebulaDeep}33`]} style={StyleSheet.absoluteFill} />
                <Txt maxFontSizeMultiplier={1} style={{ fontFamily: FONT.display, fontSize: place === 1 ? 46 : 28, lineHeight: place === 1 ? 60 : 40 }}>{place}</Txt>
            </Animated.View>
        </View>
    );
}

export default function Leaderboard() {
    const { group, name } = useLocalSearchParams<{ group?: string; name?: string }>();
    const { colors } = useTheme();
    const { bottom } = useSafeAreaInsets();
    const still = useStill();
    const { game } = useGame();
    const { play } = useGameActions();
    const [view, setView] = useState<(typeof VIEWS)[number]>('This week');
    const period: Period = view === 'This week' ? 'week' : 'all';
    const { rows, moves, failed, reload } = useBoard(period, group);
    const pull = usePull(reload);
    const mine = rows && nextPlace(rows);
    const lastWeek = async () => { tap(); const event = toCeremony(await weekResults().catch(() => []), Boolean(game?.competes)); if (event) play([event]); };
    return (
        <View style={{ flex: 1, backgroundColor: colors.bg }}>
            <Sky strength={0.8} seed={141} />
            <TopBar title={name} right={!group && <Pressable accessibilityRole="button" onPress={() => void lastWeek()} style={{ minHeight: 44, justifyContent: 'center', paddingHorizontal: 8 }}><Txt v="small" color="accentText" style={{ fontFamily: FONT.medium }}>Last week</Txt></Pressable>} />
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'baseline', justifyContent: 'space-between', columnGap: 12, paddingHorizontal: 20, paddingBottom: 4 }}>
                <Txt v="title" accessibilityRole="header">Leaderboard</Txt>
                {period === 'week' && game && <Txt v="small" color="muted">{timeLeft(game.week_ends_at)}</Txt>}
            </View>
            <Tabs items={VIEWS} value={view} onChange={setView} />
            <ScrollView contentContainerStyle={{ paddingBottom: bottom + 130 }} refreshControl={<RefreshControl {...pull} tintColor={colors.accent} />}>
                {!rows ? (failed ? <View style={{ gap: 16, padding: 32 }}><Txt color="muted" style={{ textAlign: 'center' }}>The leaderboard could not be loaded. Check your connection.</Txt><Button title="Try again" kind="secondary" onPress={() => void reload()} /></View> : <ActivityIndicator color={colors.accent} style={{ margin: 60 }} />) : !rows.length ? (
                    <Txt color="muted" style={{ textAlign: 'center', padding: 48 }}>{period === 'week' ? 'The week has just begun. The first post takes the lead.' : 'No points yet. The first post takes the lead.'}</Txt>
                ) : <>
                    <View key={`${view}-stands`} style={[styles.podium, { borderColor: colors.border }]}>{[2, 1, 3].map(place => { const row = rows.find(item => item.rank === place); return <Stand key={place} place={place} row={row} moved={row && moves.get(row.user_id)} />; })}</View>
                    {rows.filter(row => row.rank > 3).map(row => (
                        <Animated.View key={row.user_id} layout={still ? undefined : SLIDE}>
                            <Pressable accessibilityRole="button" accessibilityLabel={`${row.rank}, ${row.is_me ? 'you' : row.display_name}, ${row.points} points`} onPress={() => open(row)} style={({ pressed }) => [styles.row, { opacity: pressed ? 0.6 : 1, borderColor: colors.border }, row.is_me && { backgroundColor: `${HONEST.gold}1f` }]}>
                                <Txt v="strong" color="muted" style={styles.rank}>{row.rank}</Txt>
                                <Avatar name={row.display_name} url={row.avatar_url} size={44} />
                                <View style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: 8 }}><Txt v="strong" numberOfLines={1} style={{ flexShrink: 1 }}>{row.is_me ? 'You' : row.display_name}</Txt>{row.badge && <Badge kind={row.badge} size={20} />}<Change row={row} moved={moves.get(row.user_id)} /></View>
                                <CountUp value={row.points} v="strong" color="accentText" style={{ fontVariant: ['tabular-nums'] }} />
                            </Pressable>
                        </Animated.View>
                    ))}
                </>}
            </ScrollView>
            {rows && game?.competes && (
                <View style={[styles.mine, { bottom: bottom + 12, backgroundColor: colors.raised }]}>
                    <Txt maxFontSizeMultiplier={1.2} color="accentText" style={{ fontFamily: FONT.display, fontSize: 28, lineHeight: 36 }}>{mine ? `#${mine.me.rank}` : '–'}</Txt>
                    <View style={{ flex: 1 }}>
                        <Txt v="strong">{mine ? `You, ${mine.me.points} points` : 'You are not on this board yet'}</Txt>
                        <Txt v="small" color="muted" numberOfLines={1}>{!mine ? 'One post puts you on it' : mine.ahead ? `${mine.ahead.points} to pass ${mine.ahead.name.split(' ')[0]}` : mine.lead !== undefined ? `${mine.lead} ahead of second place` : 'You lead the board'}</Txt>
                    </View>
                    {!game.streak.posted_today && <Pressable accessibilityRole="button" onPress={() => { tap(); router.push('/compose'); }} style={[styles.post, { backgroundColor: colors.accent }]}><Txt v="small" style={{ fontFamily: FONT.bold, color: colors.onAccent }}>Post +{5 + game.streak.current}</Txt></Pressable>}
                </View>
            )}
        </View>
    );
}

const styles = StyleSheet.create({
    podium: { flexDirection: 'row', alignItems: 'flex-end', gap: 8, height: 330, marginHorizontal: 24, borderBottomWidth: 1, marginBottom: 6 },
    stand: { width: '100%', alignItems: 'center', overflow: 'hidden', borderTopLeftRadius: 16, borderTopRightRadius: 16 },
    row: { flexDirection: 'row', alignItems: 'center', gap: 14, minHeight: 64, paddingHorizontal: 20, borderBottomWidth: StyleSheet.hairlineWidth },
    rank: { width: 28, textAlign: 'center', fontVariant: ['tabular-nums'] },
    change: { fontSize: 12, lineHeight: 16 },
    moved: { paddingHorizontal: 6, paddingVertical: 1, borderRadius: 9 },
    mine: { position: 'absolute', left: 16, right: 16, flexDirection: 'row', alignItems: 'center', gap: 14, minHeight: 72, paddingHorizontal: 18, paddingVertical: 10, borderRadius: 22, borderWidth: 1, borderColor: `${HONEST.gold}80` },
    post: { minHeight: 44, justifyContent: 'center', paddingHorizontal: 16, borderRadius: 22 },
});

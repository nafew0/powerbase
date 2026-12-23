import { Pressable, StyleSheet, View } from 'react-native';
import { router } from 'expo-router';
import { useQuery } from '@tanstack/react-query';
import { businessProfile, unlockProgress } from '@/api/business';
import { readBoard } from '@/api/game';
import { BadgeShelf } from '@/features/me/BadgeShelf';
import { Checklist } from '@/features/me/Checklist';
import { Hero } from '@/features/me/Hero';
import { ordinal } from '@/features/me/words';
import { progressText, progressValue } from '@/features/profile/links';
import { useGame } from '@/game/GameProvider';
import { tap } from '@/game/haptics';
import { nextPlace } from '@/game/shared/board';
import { useSession } from '@/session/SessionProvider';
import { FONT } from '@/theme/fonts';
import { useTheme } from '@/theme/ThemeProvider';
import { Arc } from '@/ui/Arc';
import { Avatar } from '@/ui/Avatar';
import { BookOpen, CalendarDays, ChevronRight, GraduationCap, History, Lock, Settings, Star, Trophy, type LucideIcon } from '@/ui/icons';
import { IconButton } from '@/ui/IconButton';
import { Screen } from '@/ui/Screen';
import { Txt } from '@/ui/Txt';

const PLACES: [string, string, LucideIcon][] = [
    ['Contacts', '/contacts', Star], ['Classrooms', '/classrooms', GraduationCap], ['Calendar', '/calendar', CalendarDays],
    ['Leaderboard', '/leaderboard', Trophy], ['Library', '/library', BookOpen], ['Points', '/points', History],
];
const go = (path: string) => { tap(); router.push(path as never); };

function Rank({ userId }: { userId: string }) {
    const { game, thisWeek } = useGame();
    const { colors } = useTheme();
    const { data } = useQuery({ queryKey: ['my-place', userId, game?.this_week, game?.rank], queryFn: () => readBoard('week'), enabled: Boolean(game?.competes), placeholderData: old => old });
    if (!game?.competes) return null;
    const next = data && nextPlace(data);
    const hint = !game.rank ? 'One post puts you on the board' : next?.ahead ? `${next.ahead.points} to pass ${next.ahead.name.split(' ')[0]}` : game.rank === 1 ? 'You lead the week' : `of ${game.players} members`;
    return (
        <Pressable accessibilityRole="button" onPress={() => go('/leaderboard')} style={({ pressed }) => [styles.row, { opacity: pressed ? 0.6 : 1 }]}>
            <Txt maxFontSizeMultiplier={1.2} color="accentText" style={{ fontFamily: FONT.display, fontSize: 46, lineHeight: 58 }}>{game.rank ? ordinal(game.rank) : '–'}</Txt>
            <View style={{ flex: 1 }}><Txt v="strong">this week, with {thisWeek} {thisWeek === 1 ? 'point' : 'points'}</Txt><Txt v="small" color="muted">{hint}</Txt></View>
            <ChevronRight size={20} color={colors.faint} />
        </Pressable>
    );
}

/** How far the full profile is. Gone once it is open. */
function Unlock({ userId }: { userId: string }) {
    const { game } = useGame();
    const { colors } = useTheme();
    const { data: profile } = useQuery({ queryKey: ['business', userId], queryFn: () => businessProfile(userId) });
    const { data } = useQuery({ queryKey: ['unlock', userId, game?.total], queryFn: unlockProgress, enabled: profile?.full_profile === false, placeholderData: old => old });
    if (!data || profile?.full_profile !== false) return null;
    return (
        <Pressable accessibilityRole="button" onPress={() => go('/edit-profile')} style={({ pressed }) => [styles.row, { opacity: pressed ? 0.6 : 1 }]}>
            <Arc size={74} stroke={4} progress={progressValue(data)} label={`Full profile, ${progressText(data)}`}><Lock size={20} color={colors.accentText} /></Arc>
            <View style={{ flex: 1 }}><Txt v="strong">Your full profile</Txt><Txt v="small" color="muted">{progressText(data)}, for work photos and social links</Txt></View>
            <ChevronRight size={20} color={colors.faint} />
        </Pressable>
    );
}

export default function MeScreen() {
    const { me, userId } = useSession();
    const { colors } = useTheme();
    const { game } = useGame();
    const name = me?.display_name ?? '';
    return (
        <Screen title="Me" seed={131} right={(
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4, flexShrink: 1, marginRight: -10 }}><Pressable accessibilityRole="button" accessibilityLabel="My profile" onPress={() => go('/edit-profile')} style={styles.person}><Txt v="small" color="accentText" numberOfLines={1} style={{ flexShrink: 1 }}>Edit my profile</Txt><Avatar name={name} url={me?.avatar_url} size={42} /></Pressable><IconButton icon={Settings} size={22} label="Settings" color={colors.muted} onPress={() => router.push('/settings')} /></View>
        )}>
            <View style={{ gap: 34 }}>
                {game && <Hero game={game} />}
                {userId && <View style={{ gap: 14 }}><Rank userId={userId} /><Unlock userId={userId} /></View>}
                {game && <Checklist game={game} />}
                <View style={styles.tiles}>
                    {PLACES.map(([label, path, Icon]) => (
                        <Pressable key={path} accessibilityRole="button" onPress={() => go(path)} style={({ pressed }) => [styles.tile, { backgroundColor: colors.surface, borderColor: colors.border, opacity: pressed ? 0.6 : 1 }]}>
                            <Icon size={26} strokeWidth={1.4} color={colors.accentText} /><Txt v="small" numberOfLines={1} maxFontSizeMultiplier={1.2} style={{ fontFamily: FONT.medium, fontSize: 13 }}>{label}</Txt>
                        </Pressable>
                    ))}
                </View>
                {userId && game && <BadgeShelf userId={userId} weekOne={Boolean(game.week_one)} version={game.total} />}
            </View>
        </Screen>
    );
}

const styles = StyleSheet.create({
    person: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 44, flexShrink: 1 },
    row: { flexDirection: 'row', alignItems: 'center', gap: 16, minHeight: 74 },
    tiles: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
    tile: { flexBasis: '30%', flexGrow: 1, height: 96, alignItems: 'center', justifyContent: 'center', gap: 8, borderRadius: 20, borderWidth: 1 },
});

import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { router } from 'expo-router';
import { useQuery } from '@tanstack/react-query';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { listLeagues } from '@/api/leagues';
import { Announcements } from '@/features/feed/Announcements';
import { Feed } from '@/features/feed/Feed';
import { LeagueTabs } from '@/features/feed/LeagueTabs';
import { useUnread } from '@/features/inbox/InboxProvider';
import { useSession } from '@/session/SessionProvider';
import { useTheme } from '@/theme/ThemeProvider';
import { HONEST } from '@/theme/tokens';
import { Avatar } from '@/ui/Avatar';
import { Chip } from '@/ui/Chip';
import { useTabBarSpace } from '@/ui/HorizonTabBar';
import { ChevronRight, MessageCircle, Plus, Search } from '@/ui/icons';
import { IconButton } from '@/ui/IconButton';
import { LogoTile } from '@/ui/Logo';
import { MyPoints } from '@/ui/PointsPill';
import { Sky } from '@/ui/Sky';
import { Txt } from '@/ui/Txt';

export default function HomeScreen() {
    const { me, userId } = useSession();
    const { colors } = useTheme();
    const { top } = useSafeAreaInsets();
    const space = useTabBarSpace();
    const { messages } = useUnread();
    const [league, setLeague] = useState<string | null>(null);
    const { data: leagues = [] } = useQuery({ queryKey: ['leagues'], queryFn: () => listLeagues(userId!), enabled: Boolean(userId), staleTime: 5 * 60_000 });
    const chosen = leagues.find(item => item.id === league);
    return (
        <View style={{ flex: 1, backgroundColor: colors.bg }}>
            <Sky strength={0.6} seed={3} />
            <View style={[styles.top, { paddingTop: top + 6 }]}>
                <LogoTile size={38} />
                <View style={{ flex: 1 }} />
                <MyPoints />
                <IconButton icon={Search} label="Find a member" onPress={() => router.push('/search')} />
                <IconButton icon={MessageCircle} label="Messages" count={messages} onPress={() => router.push('/messages')} />
            </View>
            <LeagueTabsRow leagues={leagues} value={league} onChange={setLeague} />
            <Feed
                key={league ?? 'all'}
                group={league}
                bottom={space + 16}
                empty={chosen ? `Nothing in ${chosen.name} yet. Be the first to say something.` : 'Nothing here yet. Be the first to say something.'}
                header={
                    <View style={{ gap: 12, paddingTop: 12 }}>
                        {!league && <Announcements />}
                        {!league && (
                            <View style={styles.shortcuts}>
                                <Chip label="Classrooms" selected={false} onPress={() => router.push('/classrooms')} />
                                <Chip label="Calendar" selected={false} onPress={() => router.push('/calendar')} />
                                <Chip label="Leagues" selected={false} onPress={() => router.push('/leagues')} />
                            </View>
                        )}
                        {chosen && (
                            <Pressable accessibilityRole="button" onPress={() => router.push(`/leagues/${chosen.slug}`)} style={styles.league}>
                                <Txt color="muted" style={{ flex: 1 }}>{chosen.description}</Txt><ChevronRight size={20} color={colors.faint} />
                            </Pressable>
                        )}
                        <Pressable accessibilityRole="button" accessibilityLabel="Write a post" onPress={() => router.push(chosen?.joined ? { pathname: '/compose', params: { league: chosen.id } } : '/compose')}
                            style={({ pressed }) => [styles.write, { backgroundColor: colors.surface, opacity: pressed ? 0.7 : 1 }]}>
                            <Avatar name={me?.display_name ?? ''} url={me?.avatar_url} size={42} />
                            <Txt color="muted" style={{ flex: 1 }}>What did you learn, need or finish today?</Txt>
                            <View style={[styles.plus, { backgroundColor: colors.accent }]}><Plus size={22} strokeWidth={2.2} color={colors.onAccent} /></View>
                        </Pressable>
                    </View>
                }
            />
        </View>
    );
}

const LeagueTabsRow = (props: Parameters<typeof LeagueTabs>[0]) => <View><LeagueTabs {...props} /></View>;

const styles = StyleSheet.create({
    top: { flexDirection: 'row', alignItems: 'center', gap: 2, paddingLeft: 16, paddingRight: 8, paddingBottom: 4 },
    league: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 44, paddingHorizontal: 20 },
    shortcuts: { flexDirection: 'row', gap: 8, paddingHorizontal: 16 },
    write: { flexDirection: 'row', alignItems: 'center', gap: 14, marginHorizontal: 16, padding: 14, borderRadius: 24, borderWidth: 1, borderColor: `${HONEST.gold}59` },
    plus: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
});

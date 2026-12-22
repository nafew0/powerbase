import { ActivityIndicator, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { router } from 'expo-router';
import { useQuery } from '@tanstack/react-query';
import { listLeagues } from '@/api/leagues';
import { LeaguePlanet } from '@/features/feed/LeaguePlanet';
import { useSession } from '@/session/SessionProvider';
import { useTheme } from '@/theme/ThemeProvider';
import { ChevronRight } from '@/ui/icons';
import { Sky } from '@/ui/Sky';
import { TopBar } from '@/ui/TopBar';
import { Txt } from '@/ui/Txt';

export default function Leagues() {
    const { userId } = useSession();
    const { colors } = useTheme();
    const { data, isPending } = useQuery({ queryKey: ['leagues'], queryFn: () => listLeagues(userId!), enabled: Boolean(userId) });
    return (
        <View style={{ flex: 1, backgroundColor: colors.bg }}>
            <Sky strength={0.6} seed={61} />
            <TopBar />
            <ScrollView contentContainerStyle={{ padding: 20, paddingTop: 0 }}>
                <Txt v="title" accessibilityRole="header" style={{ marginBottom: 10 }}>Leagues</Txt>
                {isPending && <ActivityIndicator color={colors.accent} />}
                {data?.map(league => (
                    <Pressable key={league.id} accessibilityRole="button" onPress={() => router.push(`/leagues/${league.slug}`)} style={[styles.row, { borderColor: colors.border }]}>
                        <LeaguePlanet slug={league.slug} size={58} />
                        <View style={{ flex: 1 }}><Txt v="section">{league.name}</Txt><Txt v="small" color="muted">{league.members} {league.members === 1 ? 'member' : 'members'}{league.joined ? ', joined' : ''}</Txt></View>
                        <ChevronRight size={20} color={colors.faint} />
                    </Pressable>
                ))}
            </ScrollView>
        </View>
    );
}

const styles = StyleSheet.create({ row: { flexDirection: 'row', alignItems: 'center', gap: 16, paddingVertical: 14, borderBottomWidth: StyleSheet.hairlineWidth } });

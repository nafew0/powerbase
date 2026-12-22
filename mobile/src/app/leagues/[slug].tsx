import { useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { useQuery } from '@tanstack/react-query';
import { groupMembers, listLeagues, setMembership } from '@/api/leagues';
import { queryClient } from '@/api/query';
import { Feed } from '@/features/feed/Feed';
import { LeaguePlanet } from '@/features/feed/LeaguePlanet';
import { useSession } from '@/session/SessionProvider';
import { useTheme } from '@/theme/ThemeProvider';
import { Avatar } from '@/ui/Avatar';
import { Button } from '@/ui/Button';
import { ErrorText } from '@/ui/ErrorText';
import { Sheet } from '@/ui/Sheet';
import { Sky } from '@/ui/Sky';
import { TopBar } from '@/ui/TopBar';
import { Txt } from '@/ui/Txt';

export default function League() {
    const { slug } = useLocalSearchParams<{ slug: string }>();
    const { userId } = useSession();
    const { colors } = useTheme();
    const [busy, setBusy] = useState(false);
    const [leaving, setLeaving] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const { data: leagues, isPending } = useQuery({ queryKey: ['leagues'], queryFn: () => listLeagues(userId!), enabled: Boolean(userId) });
    const league = leagues?.find(item => item.slug === slug);
    const { data: members } = useQuery({ queryKey: ['members', league?.id], queryFn: () => groupMembers(league!.id), enabled: Boolean(league) });

    async function change(join: boolean) {
        if (!league || !userId) return;
        setBusy(true);
        setError(null);
        try {
            await setMembership(league.id, userId, join);
            await Promise.all([queryClient.invalidateQueries({ queryKey: ['leagues'] }), queryClient.invalidateQueries({ queryKey: ['members', league.id] })]);
        } catch { setError('That did not work. Check your connection and try again.'); } finally { setBusy(false); setLeaving(false); }
    }

    return (
        <View style={{ flex: 1, backgroundColor: colors.bg }}>
            <Sky strength={0.5} seed={62} />
            {league && <View style={styles.planet}><LeaguePlanet slug={league.slug} size={330} /></View>}
            <TopBar />
            {!league ? <View style={{ padding: 32 }}>{isPending ? <ActivityIndicator color={colors.accent} /> : <Txt color="muted">This league does not exist.</Txt>}</View> : (
                <Feed group={league.id} empty={`Nothing in ${league.name} yet. Be the first to say something.`} header={
                    <View style={styles.header}>
                        <Txt v="display" accessibilityRole="header" style={{ fontSize: 56, lineHeight: 70 }}>{league.name}</Txt>
                        <Txt v="lead">{league.description}</Txt>
                        <View style={styles.people}>
                            {members?.slice(0, 5).map((member, i) => <Pressable key={member.id} accessibilityRole="button" accessibilityLabel={member.name} onPress={() => router.push(`/member/${member.id}`)} style={{ marginLeft: i ? -10 : 0 }}><Avatar name={member.name} url={member.avatar_url} size={42} /></Pressable>)}
                            <Txt v="small" color="muted">{league.members} {league.members === 1 ? 'member' : 'members'}</Txt>
                        </View>
                        <ErrorText>{error}</ErrorText>
                        <Button title={league.joined ? 'Joined' : `Join ${league.name}`} kind={league.joined ? 'secondary' : 'primary'} busy={busy} onPress={() => (league.joined ? setLeaving(true) : void change(true))} />
                    </View>
                } />
            )}
            <Sheet open={leaving} onClose={() => setLeaving(false)}>
                <View style={{ gap: 12 }}>
                    <Txt v="section">Leave {league?.name}?</Txt>
                    <Txt color="muted">You can still read it. To post there again, join again.</Txt>
                    <Button title="Leave" busy={busy} onPress={() => void change(false)} />
                    <Button title="Stay" kind="secondary" onPress={() => setLeaving(false)} />
                </View>
            </Sheet>
        </View>
    );
}

const styles = StyleSheet.create({
    planet: { position: 'absolute', right: -110, top: -96, opacity: 0.9 },
    header: { padding: 20, paddingTop: 90, gap: 12 },
    people: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 44 },
});

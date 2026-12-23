import { useState } from 'react';
import { ActivityIndicator, Alert, ScrollView, StyleSheet, View } from 'react-native';
import { useQuery } from '@tanstack/react-query';
import { blockedMembers, unblockMember, type Blocked } from '@/api/safety';
import { peopleChanged } from '@/features/safety/SafetySheet';
import { useTheme } from '@/theme/ThemeProvider';
import { Avatar } from '@/ui/Avatar';
import { Button } from '@/ui/Button';
import { Sky } from '@/ui/Sky';
import { TopBar } from '@/ui/TopBar';
import { Txt } from '@/ui/Txt';

export default function BlockedMembers() {
    const { colors } = useTheme();
    const [busy, setBusy] = useState<string | null>(null);
    const { data, isError, refetch } = useQuery({ queryKey: ['blocked'], queryFn: blockedMembers, staleTime: 0 });
    const unblock = async (person: Blocked) => {
        setBusy(person.user_id);
        try { await unblockMember(person.user_id); peopleChanged(); } catch (error) { Alert.alert('That did not work', (error as Error).message); } finally { setBusy(null); }
    };
    return (
        <View style={{ flex: 1, backgroundColor: colors.bg }}>
            <Sky strength={0.4} seed={241} />
            <TopBar />
            <ScrollView contentContainerStyle={{ gap: 16, padding: 20, paddingTop: 4 }}>
                <Txt v="title" accessibilityRole="header">Blocked members</Txt>
                <Txt color="muted">You do not see each other, and your chat is hidden. After unblocking, posts and the chat come back. The leaderboard still shows everyone’s name.</Txt>
                {!data ? (isError ? <View style={{ gap: 12 }}><Txt color="muted">Your list could not be loaded. Check your connection.</Txt><Button title="Try again" kind="secondary" onPress={() => void refetch()} /></View> : <ActivityIndicator color={colors.accent} />)
                    : !data.length ? <Txt v="lead" style={{ paddingVertical: 24 }}>You have not blocked anyone.</Txt>
                        : data.map(person => (
                            <View key={person.user_id} style={[styles.row, { borderColor: colors.border }]}>
                                <Avatar name={person.display_name} url={person.avatar_url} size={46} />
                                <View style={{ flex: 1 }}><Txt v="strong" numberOfLines={1}>{person.display_name}</Txt><Txt v="small" color="muted" numberOfLines={1}>@{person.username}</Txt></View>
                                <Button title="Unblock" kind="secondary" busy={busy === person.user_id} accessibilityLabel={`Unblock ${person.display_name}`} onPress={() => void unblock(person)} />
                            </View>
                        ))}
            </ScrollView>
        </View>
    );
}

const styles = StyleSheet.create({ row: { flexDirection: 'row', alignItems: 'center', gap: 14, minHeight: 76, borderBottomWidth: StyleSheet.hairlineWidth } });

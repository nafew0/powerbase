import { Linking, ScrollView, StyleSheet, View } from 'react-native';
import { useQuery } from '@tanstack/react-query';
import { mutedTopics, setTopic } from '@/api/alerts';
import { queryClient } from '@/api/query';
import { PushPrompt, usePermission } from '@/features/inbox/PushPrompt';
import { useSession } from '@/session/SessionProvider';
import { useTheme } from '@/theme/ThemeProvider';
import { Button } from '@/ui/Button';
import { ErrorText } from '@/ui/ErrorText';
import { Sky } from '@/ui/Sky';
import { Toggle } from '@/ui/Toggle';
import { TopBar } from '@/ui/TopBar';
import { Txt } from '@/ui/Txt';

// The same names as push_rules.topic in the database.
const TOPICS = [
    { topic: 'messages', label: 'Chat messages', text: 'Shows who wrote, never what' },
    { topic: 'replies', label: 'Comments, replies and mentions', text: 'On your posts and comments' },
    { topic: 'requests', label: 'Service requests', text: 'Shows what kind, never the details' },
    { topic: 'events', label: 'Events', text: 'New ones, and reminders for those you said yes to' },
    { topic: 'announcements', label: 'Announcements', text: 'News from Dylan and Lexi' },
    { topic: 'streak', label: 'Streak reminder', text: 'In the evening, only when your streak would break' },
];
const STAFF = { topic: 'reports', label: 'Reports', text: 'When a member reports something' };

export default function AlertSettings() {
    const { me, userId } = useSession();
    const topics = ['admin', 'superadmin', 'moderator'].includes(me?.role ?? '') ? [...TOPICS, STAFF] : TOPICS;
    const { colors } = useTheme();
    const { state } = usePermission();
    const { data: muted, isError } = useQuery({ queryKey: ['muted'], queryFn: mutedTopics });
    const change = (topic: string, on: boolean) => {
        if (!userId || !muted) return;
        queryClient.setQueryData(['muted'], on ? muted.filter(item => item !== topic) : [...muted, topic]);
        setTopic(userId, topic, on).catch(() => void queryClient.invalidateQueries({ queryKey: ['muted'] }));
    };
    return (
        <View style={{ flex: 1, backgroundColor: colors.bg }}>
            <Sky strength={0.5} seed={102} />
            <TopBar />
            <ScrollView contentContainerStyle={{ padding: 20, paddingTop: 4, gap: 16 }}>
                <Txt v="title" accessibilityRole="header">Phone notifications</Txt>
                <PushPrompt text="Turn them on to hear about messages and replies when PowerBase is closed." action="Turn on notifications" />
                {state === 'denied' && (
                    <View style={{ gap: 12 }}>
                        <Txt color="muted">Notifications are off for PowerBase in your phone's settings.</Txt>
                        <Button title="Open settings" kind="secondary" onPress={() => void Linking.openSettings()} />
                    </View>
                )}
                <ErrorText>{isError ? 'Your choices could not be loaded. Check your connection.' : null}</ErrorText>
                <View>
                    {topics.map(({ topic, label, text }) => (
                        <View key={topic} style={[styles.row, { borderColor: colors.border }]}>
                            <View style={{ flex: 1 }}><Txt v="strong">{label}</Txt><Txt v="small" color="muted">{text}</Txt></View>
                            <Toggle label={label} disabled={!muted} on={!muted?.includes(topic)} onChange={on => change(topic, on)} />
                        </View>
                    ))}
                </View>
                <Txt v="small" color="muted">You always hear about your application, your first week and decisions about your account. Reactions and new followers stay in the Alerts tab.</Txt>
            </ScrollView>
        </View>
    );
}

const styles = StyleSheet.create({ row: { flexDirection: 'row', alignItems: 'center', gap: 16, minHeight: 72, paddingVertical: 10, borderBottomWidth: StyleSheet.hairlineWidth } });

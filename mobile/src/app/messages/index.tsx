import { ActivityIndicator, FlatList, Pressable, RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import { router } from 'expo-router';
import { useQuery } from '@tanstack/react-query';
import { conversations, PHOTO_ONLY, type Conversation } from '@/api/chat';
import { chatTime } from '@/features/inbox/days';
import { PushPrompt } from '@/features/inbox/PushPrompt';
import { FONT } from '@/theme/fonts';
import { useTheme } from '@/theme/ThemeProvider';
import { Avatar } from '@/ui/Avatar';
import { Button } from '@/ui/Button';
import { SquarePen } from '@/ui/icons';
import { IconButton } from '@/ui/IconButton';
import { Sky } from '@/ui/Sky';
import { TopBar } from '@/ui/TopBar';
import { Txt } from '@/ui/Txt';
import { usePull } from '@/ui/usePull';

const open = (id: string) => router.push(`/messages/${id}`);
const start = () => router.push({ pathname: '/search', params: { chat: '1' } });
const preview = (chat: Conversation) => `${chat.last_mine ? 'You: ' : ''}${chat.last_message === PHOTO_ONLY ? (chat.last_photo ? 'Photo' : 'File') : chat.last_message.replace(/\s+/g, ' ')}`;

function Online({ size, children }: { size: number; children: React.ReactNode }) {
    const { colors } = useTheme();
    return <View>{children}<View style={{ position: 'absolute', right: 1, bottom: 1, width: size, height: size, borderRadius: size, borderWidth: 3, borderColor: colors.bg, backgroundColor: colors.good }} /></View>;
}

export default function Messages() {
    const { colors } = useTheme();
    const { data, isPending, isError, refetch } = useQuery({ queryKey: ['conversations'], queryFn: conversations, staleTime: 0, refetchInterval: 60_000 });
    const pull = usePull(refetch);
    const online = data?.filter(chat => chat.other.online) ?? [];
    return (
        <View style={{ flex: 1, backgroundColor: colors.bg }}>
            <Sky strength={0.5} seed={111} />
            <TopBar right={<IconButton icon={SquarePen} size={22} label="New chat" color={colors.accentText} onPress={start} />} />
            <FlatList
                data={data}
                keyExtractor={chat => chat.other.id}
                contentContainerStyle={{ paddingBottom: 40 }}
                refreshControl={<RefreshControl {...pull} tintColor={colors.accent} />}
                ListHeaderComponent={
                    <View style={{ gap: 14, paddingBottom: 8 }}>
                        <Txt v="title" accessibilityRole="header" style={{ paddingHorizontal: 20 }}>Messages</Txt>
                        {online.length > 0 && (
                            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.online}>
                                {online.map(({ other }) => (
                                    <Pressable key={other.id} accessibilityRole="button" accessibilityLabel={`${other.name}, online`} onPress={() => open(other.id)} style={{ alignItems: 'center', gap: 8, maxWidth: 76 }}>
                                        <Online size={16}><Avatar name={other.name} url={other.avatar_url} size={62} /></Online>
                                        <Txt v="small" numberOfLines={1} style={{ fontSize: 13 }}>{other.name.split(' ')[0]}</Txt>
                                    </Pressable>
                                ))}
                            </ScrollView>
                        )}
                        <View style={{ paddingHorizontal: 20 }}><PushPrompt text="Hear about new messages when PowerBase is closed. The text never shows on your lock screen." action="Turn on notifications" /></View>
                    </View>
                }
                ListEmptyComponent={isPending ? <ActivityIndicator color={colors.accent} style={{ margin: 32 }} /> : (
                    <View style={styles.empty}>
                        <Txt color="muted" style={{ textAlign: 'center' }}>{isError ? 'Your chats could not be loaded. Check your connection.' : 'No chats yet. Find someone whose work you need and say hello.'}</Txt>
                        <Button title={isError ? 'Try again' : 'Find a member'} kind="secondary" onPress={isError ? () => void refetch() : start} />
                    </View>
                )}
                renderItem={({ item }) => {
                    const waiting = item.unread > 0;
                    return (
                        <Pressable accessibilityRole="button" accessibilityLabel={`${item.other.name}. ${waiting ? `${item.unread} unread. ` : ''}${preview(item)}. ${chatTime(item.last_at)}`} onPress={() => open(item.other.id)} style={({ pressed }) => [styles.row, { opacity: pressed ? 0.6 : 1 }]}>
                            <Avatar name={item.other.name} url={item.other.avatar_url} size={56} />
                            <View style={{ flex: 1, gap: 2 }}>
                                <View style={styles.line}><Txt v="strong" numberOfLines={1} style={{ flex: 1 }}>{item.other.name}</Txt><Txt v="small" color={waiting ? 'accentText' : 'muted'} style={{ fontSize: 13 }}>{chatTime(item.last_at)}</Txt></View>
                                <View style={styles.line}>
                                    <Txt numberOfLines={1} color={waiting ? 'text' : 'muted'} style={{ flex: 1, fontFamily: waiting ? FONT.medium : FONT.body }}>{preview(item)}</Txt>
                                    {waiting && <View style={[styles.count, { backgroundColor: colors.accent }]}><Txt maxFontSizeMultiplier={1.2} style={{ fontFamily: FONT.bold, fontSize: 12, lineHeight: 16, color: colors.onAccent }}>{item.unread > 99 ? '99+' : item.unread}</Txt></View>}
                                </View>
                            </View>
                        </Pressable>
                    );
                }}
            />
        </View>
    );
}

const styles = StyleSheet.create({
    online: { gap: 18, paddingHorizontal: 20, paddingTop: 4 },
    row: { flexDirection: 'row', alignItems: 'center', gap: 14, paddingHorizontal: 20, paddingVertical: 12, minHeight: 80 },
    line: { flexDirection: 'row', alignItems: 'center', gap: 10 },
    count: { minWidth: 22, height: 22, borderRadius: 11, paddingHorizontal: 6, alignItems: 'center', justifyContent: 'center' },
    empty: { gap: 16, padding: 32 },
});

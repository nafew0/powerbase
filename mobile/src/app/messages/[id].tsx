import { useMemo, useRef, useState } from 'react';
import { ActivityIndicator, Alert, FlatList, KeyboardAvoidingView, Platform, Pressable, StyleSheet, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { useQuery } from '@tanstack/react-query';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { deleteMessage, type Message } from '@/api/chat';
import { memberPage } from '@/api/members';
import { queryClient } from '@/api/query';
import { Bubble } from '@/features/chat/Bubble';
import { ChatBar } from '@/features/chat/ChatBar';
import { useChat } from '@/features/chat/useChat';
import { layout } from '@/features/inbox/days';
import { SafetySheet } from '@/features/safety/SafetySheet';
import { tap } from '@/game/haptics';
import { useSession } from '@/session/SessionProvider';
import { useTheme } from '@/theme/ThemeProvider';
import { Avatar } from '@/ui/Avatar';
import { Button } from '@/ui/Button';
import { ChevronLeft, Ellipsis, Trash } from '@/ui/icons';
import { IconButton } from '@/ui/IconButton';
import { SheetItem } from '@/ui/Sheet';
import { Sky } from '@/ui/Sky';
import { goBack } from '@/ui/TopBar';
import { Txt } from '@/ui/Txt';

export default function ChatScreen() {
    const { id } = useLocalSearchParams<{ id: string }>();
    const { userId } = useSession();
    return userId ? <Chat key={id} me={userId} other={id} /> : null;
}

function Chat({ me, other }: { me: string; other: string }) {
    const { colors } = useTheme();
    const { top, bottom } = useSafeAreaInsets();
    const [chosen, setChosen] = useState<Message | null>(null);
    const [menu, setMenu] = useState(false);
    // Kept while the sheet slides away.
    const last = useRef<Message | null>(null);
    if (chosen) last.current = chosen;
    const { data: person, isPending: finding } = useQuery({ queryKey: ['member', other], queryFn: () => memberPage(other), refetchInterval: 60_000 });
    const chat = useChat(me, other);
    const rows = useMemo(() => layout(chat.all), [chat.all]);
    const name = person?.name ?? '';

    const remove = async (message: Message) => {
        setChosen(null);
        try {
            await deleteMessage(message.id);
            for (const key of [['chat', other], ['conversations']]) void queryClient.invalidateQueries({ queryKey: key });
        } catch { Alert.alert('The message was not deleted', 'Check your connection and try again.'); }
    };

    return (
        <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1, backgroundColor: colors.bg }}>
            <Sky strength={0.6} seed={121} />
            <View style={[styles.top, { paddingTop: top + 2, borderColor: colors.border }]}>
                <IconButton icon={ChevronLeft} size={26} label="Back" color={colors.accentText} onPress={goBack} />
                {person && (
                    <Pressable accessibilityRole="button" accessibilityLabel={`${name}${person.online ? ', online' : ''}. Opens the profile`} onPress={() => router.push(`/member/${person.id}`)} style={styles.person}>
                        <Avatar name={name} url={person.avatar_url} size={42} />
                        <View style={{ flex: 1 }}><Txt v="strong" numberOfLines={1}>{name}</Txt>{person.online && <Txt v="small" color="good" style={{ fontSize: 13, lineHeight: 17 }}>Online</Txt>}</View>
                    </Pressable>
                )}
                {person && <IconButton icon={Ellipsis} size={22} label={`More about ${name}`} color={colors.faint} onPress={() => setMenu(true)} />}
            </View>
            {!person && !finding ? <Txt color="muted" style={{ padding: 32, textAlign: 'center' }}>This member is no longer here.</Txt> : <>
                {chat.isPending ? <ActivityIndicator color={colors.accent} style={{ flex: 1 }} /> : chat.isError && !chat.messages.length ? (
                    <View style={styles.empty}><Txt color="muted" style={{ textAlign: 'center' }}>The messages could not be loaded. Check your connection.</Txt><Button title="Try again" kind="secondary" onPress={() => void chat.refetch()} /></View>
                ) : !rows.length ? (
                    <View style={styles.empty}><Avatar name={name} url={person?.avatar_url} size={96} /><Txt v="section" style={{ textAlign: 'center' }}>Say hello to {name.split(' ')[0]}</Txt></View>
                ) : (
                    <FlatList
                        data={rows}
                        inverted
                        style={{ flex: 1 }}
                        keyExtractor={row => row.message.id}
                        keyboardShouldPersistTaps="handled"
                        keyboardDismissMode="interactive"
                        contentContainerStyle={{ paddingHorizontal: 16, paddingVertical: 12 }}
                        onEndReached={() => { if (chat.hasNextPage && !chat.isFetchingNextPage) void chat.fetchNextPage(); }}
                        onEndReachedThreshold={0.6}
                        ListFooterComponent={chat.isFetchingNextPage ? <ActivityIndicator color={colors.accent} style={{ margin: 16 }} /> : undefined}
                        renderItem={({ item: { message, ...place } }) => {
                            const outgoing = chat.outbox.find(item => item.id === message.id);
                            const mine = message.sender_id === me;
                            return <Bubble message={message} mine={mine} by={mine ? 'you' : name} {...place} outgoing={outgoing} onRetry={outgoing && (() => chat.retry(outgoing))} onHold={!outgoing ? () => { tap(); setChosen(message); } : undefined} />;
                        }}
                    />
                )}
                {person && <ChatBar name={name} bottom={bottom} onSend={chat.send} />}
            </>}
            <SafetySheet subject={last.current && person ? { kind: 'message', id: last.current.id, author: last.current.sender_id === me ? { ...person, id: me } : person } : null} open={Boolean(chosen)} onClose={() => setChosen(null)} onBlocked={goBack}>
                {last.current?.sender_id === me && <SheetItem icon={Trash} danger label="Delete message" onPress={() => chosen && void remove(chosen)} />}
            </SafetySheet>
            <SafetySheet subject={person ? { kind: 'member', id: person.id, author: person } : null} open={menu} onClose={() => setMenu(false)} onBlocked={goBack} />
        </KeyboardAvoidingView>
    );
}

const styles = StyleSheet.create({
    top: { flexDirection: 'row', alignItems: 'center', gap: 4, minHeight: 56, paddingLeft: 6, paddingRight: 16, paddingBottom: 8, borderBottomWidth: StyleSheet.hairlineWidth },
    person: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 48 },
    empty: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 16, padding: 32 },
});

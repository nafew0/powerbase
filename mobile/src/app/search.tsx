import { useEffect, useState } from 'react';
import { ActivityIndicator, FlatList, Pressable, StyleSheet, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { useQuery } from '@tanstack/react-query';
import { searchMembers } from '@/api/leagues';
import { useSession } from '@/session/SessionProvider';
import { useTheme } from '@/theme/ThemeProvider';
import { Avatar } from '@/ui/Avatar';
import { Field } from '@/ui/Field';
import { ChevronRight } from '@/ui/icons';
import { Sky } from '@/ui/Sky';
import { TopBar } from '@/ui/TopBar';
import { Txt } from '@/ui/Txt';

export default function Search() {
    const { chat } = useLocalSearchParams<{ chat?: string }>();
    const { userId } = useSession();
    const { colors } = useTheme();
    const [text, setText] = useState('');
    const [term, setTerm] = useState('');
    useEffect(() => { const timer = setTimeout(() => setTerm(text.trim()), 300); return () => clearTimeout(timer); }, [text]);
    const { data, isFetching, isError } = useQuery({ queryKey: ['search', term], queryFn: () => searchMembers(term), enabled: term.length > 1, placeholderData: old => old });
    return (
        <View style={{ flex: 1, backgroundColor: colors.bg }}>
            <Sky strength={0.5} seed={63} />
            <TopBar title={chat ? 'New chat' : 'Find a member'} />
            <FlatList
                data={term.length > 1 ? data?.filter(person => !chat || person.id !== userId) : []}
                keyExtractor={person => person.id}
                keyboardShouldPersistTaps="handled"
                keyboardDismissMode="on-drag"
                contentContainerStyle={{ padding: 20, paddingTop: 8 }}
                ListHeaderComponent={<View style={{ marginBottom: 12 }}><Field label="Name" value={text} onChangeText={setText} placeholder="Arif" autoFocus autoCorrect={false} returnKeyType="search" /></View>}
                ListEmptyComponent={isFetching ? <ActivityIndicator color={colors.accent} /> : <Txt color="muted">{isError ? 'The search did not work. Check your connection.' : term.length > 1 ? `No one called "${term}".` : 'Type at least two letters.'}</Txt>}
                renderItem={({ item }) => (
                    <Pressable accessibilityRole="button" accessibilityLabel={`${item.name}, @${item.username}`} onPress={() => (chat ? router.replace(`/messages/${item.id}`) : router.push(`/member/${item.id}`))} style={[styles.row, { borderColor: colors.border }]}>
                        <Avatar name={item.name} url={item.avatar_url} size={48} />
                        <View style={{ flex: 1 }}><Txt v="strong">{item.name}</Txt><Txt v="small" color="muted">@{item.username}</Txt></View>
                        <ChevronRight size={20} color={colors.faint} />
                    </Pressable>
                )}
            />
        </View>
    );
}

const styles = StyleSheet.create({ row: { flexDirection: 'row', alignItems: 'center', gap: 14, minHeight: 68, borderBottomWidth: StyleSheet.hairlineWidth } });

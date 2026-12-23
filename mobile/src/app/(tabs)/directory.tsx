import { useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, FlatList, Pressable, RefreshControl, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { router } from 'expo-router';
import { useInfiniteQuery, useQuery } from '@tanstack/react-query';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { choices, DIRECTORY_PAGE, searchDirectory, type Filters } from '@/api/business';
import { ListingRow } from '@/features/directory/ListingRow';
import { SkyMap } from '@/features/directory/SkyMap';
import { tap } from '@/game/haptics';
import { useSession } from '@/session/SessionProvider';
import { FONT } from '@/theme/fonts';
import { useTheme } from '@/theme/ThemeProvider';
import { HONEST } from '@/theme/tokens';
import { Button } from '@/ui/Button';
import { Chip } from '@/ui/Chip';
import { useTabBarSpace } from '@/ui/HorizonTabBar';
import { List, Orbit, Search, SlidersHorizontal, Star, type LucideIcon } from '@/ui/icons';
import { IconButton } from '@/ui/IconButton';
import { Sheet } from '@/ui/Sheet';
import { Sky } from '@/ui/Sky';
import { Txt } from '@/ui/Txt';
import { usePull } from '@/ui/usePull';

function ViewButton({ icon: Icon, label, on, onPress }: { icon: LucideIcon; label: string; on: boolean; onPress: () => void }) {
    const { colors } = useTheme();
    return <Pressable accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ selected: on }} onPress={() => { tap(); onPress(); }} style={[styles.view, on && { backgroundColor: colors.accent }]}><Icon size={20} strokeWidth={1.8} color={on ? colors.onAccent : colors.muted} /></Pressable>;
}

export default function Directory() {
    const { me } = useSession();
    const { colors, mode } = useTheme();
    const { top } = useSafeAreaInsets();
    const space = useTabBarSpace();
    const [sky, setSky] = useState(true);
    const [text, setText] = useState('');
    const [filters, setFilters] = useState<Filters>({});
    const [open, setOpen] = useState(false);
    useEffect(() => { const timer = setTimeout(() => setFilters(old => ({ ...old, query: text.trim() })), 300); return () => clearTimeout(timer); }, [text]);

    const { data: options } = useQuery({ queryKey: ['choices'], queryFn: choices, staleTime: 60 * 60_000 });
    const query = useInfiniteQuery({
        queryKey: ['directory', filters],
        queryFn: ({ pageParam }) => searchDirectory(filters, pageParam),
        initialPageParam: 0,
        getNextPageParam: (last, pages) => (last.length === DIRECTORY_PAGE && pages.flat().length < last[0].total ? pages.flat().length : undefined),
        placeholderData: old => old,
    });
    const rows = useMemo(() => { const seen = new Set<string>(); return (query.data?.pages.flat() ?? []).filter(row => !seen.has(row.user_id) && seen.add(row.user_id)); }, [query.data]);
    const pull = usePull(query.refetch);
    const extra = Number(Boolean(filters.league)) + Number(Boolean(filters.area));
    const areas = options?.markets.filter(market => market.group_id === filters.league) ?? [];
    const nothing = query.isError && !rows.length
        ? <View style={{ gap: 16 }}><Txt color="muted" style={styles.center}>The directory could not be loaded. Check your connection.</Txt><Button title="Try again" kind="secondary" onPress={() => void query.refetch()} /></View>
        : <Txt color="muted" style={styles.center}>{filters.query || filters.trade || extra ? 'No one matches yet. Try another trade or area.' : 'No listings yet. The first ones show up here.'}</Txt>;

    return (
        <View style={{ flex: 1, backgroundColor: colors.bg }}>
            <Sky strength={0.8} seed={31} />
            <View style={{ paddingTop: top + 12, gap: 12 }}>
                <View style={styles.head}>
                    <Txt v="title" accessibilityRole="header" style={{ flex: 1 }}>Directory</Txt>
                    <IconButton icon={Star} label="Saved contacts" color={colors.accentText} onPress={() => router.push('/contacts')} />
                    <View style={[styles.views, { backgroundColor: colors.surface, borderColor: colors.border }]}>
                        <ViewButton icon={Orbit} label="Sky view" on={sky} onPress={() => setSky(true)} />
                        <ViewButton icon={List} label="List view" on={!sky} onPress={() => setSky(false)} />
                    </View>
                </View>
                <View style={{ paddingHorizontal: 16, justifyContent: 'center' }}>
                    <TextInput accessibilityLabel="Search by name, trade or area" placeholder="Name, trade or area" placeholderTextColor={colors.faint} keyboardAppearance={mode === 'night' ? 'dark' : 'light'} selectionColor={colors.accent}
                        onChangeText={setText} autoCorrect={false} returnKeyType="search" clearButtonMode="while-editing" maxFontSizeMultiplier={1.4} style={[styles.input, { color: colors.text, backgroundColor: colors.surface, borderColor: colors.border }]} />
                    <View style={styles.glass}><Search size={20} color={colors.faint} /></View>
                </View>
                <ScrollView horizontal showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="handled" contentContainerStyle={{ gap: 8, paddingHorizontal: 16 }}>
                    <Pressable accessibilityRole="button" accessibilityLabel={extra ? `League and area, ${extra} chosen` : 'League and area'} onPress={() => { tap(); setOpen(true); }} style={[styles.filter, { borderColor: extra ? HONEST.gold : colors.border, backgroundColor: extra ? `${HONEST.gold}2e` : colors.surface }]}><SlidersHorizontal size={18} color={extra ? colors.accentText : colors.muted} /></Pressable>
                    <Chip label="All" selected={!filters.trade} onPress={() => setFilters(old => ({ ...old, trade: null }))} />
                    {options?.trades.map(trade => <Chip key={trade.id} label={trade.name} selected={filters.trade === trade.id} onPress={() => setFilters(old => ({ ...old, trade: old.trade === trade.id ? null : trade.id }))} />)}
                </ScrollView>
                {filters.trade && filters.area && <View style={{ paddingHorizontal: 16 }}><Button title="Ask for help with this" kind="secondary" onPress={() => router.push({ pathname: '/new-request', params: { league: filters.league!, trade: filters.trade!, area: filters.area! } })} /></View>}
            </View>
            {query.isPending ? <ActivityIndicator color={colors.accent} style={{ margin: 40 }} /> : sky ? (
                rows.length ? <SkyMap rows={rows} me={{ name: me?.display_name ?? '', url: me?.avatar_url ?? null }} bottom={space + 14} /> : <View style={{ padding: 40 }}>{nothing}</View>
            ) : (
                <FlatList
                    data={rows}
                    keyExtractor={row => row.user_id}
                    renderItem={({ item }) => <ListingRow row={item} />}
                    keyboardShouldPersistTaps="handled"
                    keyboardDismissMode="on-drag"
                    contentContainerStyle={{ paddingHorizontal: 20, paddingTop: 6, paddingBottom: space + 20 }}
                    refreshControl={<RefreshControl {...pull} tintColor={colors.accent} />}
                    onEndReachedThreshold={0.6}
                    onEndReached={() => { if (query.hasNextPage && !query.isFetchingNextPage) void query.fetchNextPage(); }}
                    ListEmptyComponent={<View style={{ padding: 40 }}>{nothing}</View>}
                    ListFooterComponent={query.isFetchingNextPage ? <ActivityIndicator color={colors.accent} style={{ margin: 24 }} /> : undefined}
                />
            )}
            <Sheet open={open} onClose={() => setOpen(false)}>
                <View style={{ gap: 14 }}>
                    <Txt v="section" accessibilityRole="header">League</Txt>
                    <View style={styles.chips}>{options?.leagues.map(league => <Chip key={league.id} label={league.name} selected={filters.league === league.id} onPress={() => setFilters(old => ({ ...old, league: old.league === league.id ? null : league.id, area: null }))} />)}</View>
                    {areas.length > 0 && <>
                        <Txt v="section" accessibilityRole="header">Area</Txt>
                        <ScrollView style={{ maxHeight: 220 }} contentContainerStyle={styles.chips}>{areas.map(area => <Chip key={area.id} label={area.name} selected={filters.area === area.id} onPress={() => setFilters(old => ({ ...old, area: old.area === area.id ? null : area.id }))} />)}</ScrollView>
                    </>}
                    <Button title="Show" onPress={() => setOpen(false)} />
                    {extra > 0 && <Button title="Clear" kind="ghost" onPress={() => setFilters(old => ({ ...old, league: null, area: null }))} />}
                </View>
            </Sheet>
        </View>
    );
}

const styles = StyleSheet.create({
    head: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingLeft: 20, paddingRight: 16 },
    views: { flexDirection: 'row', gap: 4, padding: 3, borderRadius: 26, borderWidth: 1 },
    view: { width: 46, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
    input: { height: 50, paddingVertical: 0, borderRadius: 25, borderWidth: 1, paddingLeft: 46, paddingRight: 14, fontFamily: FONT.body, fontSize: 16 },
    glass: { position: 'absolute', left: 32, pointerEvents: 'none' },
    filter: { width: 48, minHeight: 44, borderRadius: 22, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
    chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
    center: { textAlign: 'center' },
});

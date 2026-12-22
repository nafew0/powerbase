import { useCallback, useRef, type ReactElement } from 'react';
import { ActivityIndicator, FlatList, Pressable, RefreshControl, StyleSheet, View } from 'react-native';
import Animated, { FadeInUp, FadeOutUp } from 'react-native-reanimated';
import type { Post } from '@/api/feed';
import { tap } from '@/game/haptics';
import { FONT } from '@/theme/fonts';
import { useTheme } from '@/theme/ThemeProvider';
import { Button } from '@/ui/Button';
import { ArrowUp } from '@/ui/icons';
import { Txt } from '@/ui/Txt';
import { PostCard } from './PostCard';
import { useFeed, type FeedOptions } from './useFeed';

interface FeedProps extends FeedOptions { header?: ReactElement; bottom?: number; empty: string }

export function Feed({ group, author, header, bottom = 40, empty }: FeedProps) {
    const { colors } = useTheme();
    const list = useRef<FlatList<Post>>(null);
    const feed = useFeed({ group, author });
    const { posts, fresh, refresh, hasNextPage, isFetchingNextPage, fetchNextPage, isPending, isError, isRefetching } = feed;
    const render = useCallback(({ item }: { item: Post }) => <PostCard post={item} />, []);
    const showNew = async () => { tap(); await refresh(); list.current?.scrollToOffset({ offset: 0, animated: true }); };
    return (
        <View style={{ flex: 1 }}>
            <FlatList
                ref={list}
                data={posts}
                keyExtractor={post => post.id}
                renderItem={render}
                ListHeaderComponent={header}
                contentContainerStyle={{ paddingBottom: bottom }}
                onEndReachedThreshold={0.6}
                onEndReached={() => { if (hasNextPage && !isFetchingNextPage) void fetchNextPage(); }}
                refreshControl={<RefreshControl refreshing={isRefetching && !isFetchingNextPage} onRefresh={() => void refresh()} tintColor={colors.accent} colors={[colors.accent]} progressBackgroundColor={colors.surface} />}
                initialNumToRender={6}
                maxToRenderPerBatch={6}
                windowSize={9}
                ListEmptyComponent={
                    <View style={styles.empty}>
                        {isPending ? <ActivityIndicator color={colors.accent} /> : isError ? <>
                            <Txt color="muted" style={{ textAlign: 'center' }}>The posts could not be loaded. Check your connection.</Txt>
                            <Button title="Try again" kind="secondary" onPress={() => void refresh()} />
                        </> : <Txt color="muted" style={{ textAlign: 'center' }}>{empty}</Txt>}
                    </View>
                }
                ListFooterComponent={isFetchingNextPage ? <ActivityIndicator color={colors.accent} style={{ margin: 24 }} /> : posts.length > 4 && !hasNextPage ? <Txt v="small" color="faint" style={{ textAlign: 'center', padding: 28 }}>You've seen it all.</Txt> : undefined}
            />
            {fresh > 0 && (
                <Animated.View entering={FadeInUp} exiting={FadeOutUp} style={styles.fresh}>
                    <Pressable accessibilityRole="button" onPress={() => void showNew()} style={[styles.pill, { backgroundColor: colors.accent }]}>
                        <ArrowUp size={18} strokeWidth={2.4} color={colors.onAccent} />
                        <Txt v="small" style={{ fontFamily: FONT.bold, color: colors.onAccent }}>{fresh} new {fresh === 1 ? 'post' : 'posts'}</Txt>
                    </Pressable>
                </Animated.View>
            )}
        </View>
    );
}

const styles = StyleSheet.create({
    empty: { padding: 48, gap: 18, alignItems: 'center' },
    fresh: { position: 'absolute', top: 10, left: 0, right: 0, alignItems: 'center', pointerEvents: 'box-none' },
    pill: { flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 44, paddingHorizontal: 18, borderRadius: 22 },
});

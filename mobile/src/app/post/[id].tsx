import { useEffect, useRef, useState, type ComponentRef } from 'react';
import { ActivityIndicator, KeyboardAvoidingView, Platform, ScrollView, View } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/api/client';
import { onePost, type Comment, type Post } from '@/api/feed';
import { queryClient } from '@/api/query';
import { isHidden } from '@/api/safety';
import { CommentBar } from '@/features/feed/CommentBar';
import { CommentList } from '@/features/feed/CommentList';
import { patchPost, type FeedData } from '@/features/feed/cache';
import { HtmlText } from '@/features/feed/HtmlText';
import { PostActions, PostHeader } from '@/features/feed/PostCard';
import { PostPhotos } from '@/features/feed/PostPhotos';
import { HiddenNote } from '@/features/safety/SafetySheet';
import { useSession } from '@/session/SessionProvider';
import { useTheme } from '@/theme/ThemeProvider';
import { Button } from '@/ui/Button';
import { MyPoints } from '@/ui/PointsPill';
import { Sky } from '@/ui/Sky';
import { goBack, TopBar } from '@/ui/TopBar';
import { Txt } from '@/ui/Txt';

/** The post as the feed already has it, so it opens at once. */
function fromFeed(id: string): Post | undefined {
    for (const [, data] of queryClient.getQueriesData<FeedData>({ queryKey: ['feed'] })) {
        const post = data?.pages.flat().find(item => item.id === id);
        if (post) return post;
    }
}

export default function PostScreen() {
    const { id } = useLocalSearchParams<{ id: string }>();
    const { colors } = useTheme();
    const { userId } = useSession();
    const scroll = useRef<ComponentRef<typeof ScrollView>>(null);
    const [replyTo, setReplyTo] = useState<Comment | null>(null);
    const { data: post, isPending, isError, refetch } = useQuery({ queryKey: ['post', id], queryFn: () => onePost(id), initialData: () => fromFeed(id), initialDataUpdatedAt: 0 });

    const { data: hidden } = useQuery({ queryKey: ['hidden', id], queryFn: () => isHidden(id), enabled: Boolean(userId) && post?.author.id === userId, staleTime: 0 });

    useEffect(() => {
        const channel = supabase.channel(`mobile-comments-${id}`)
            .on('postgres_changes', { event: '*', schema: 'public', table: 'comments', filter: `post_id=eq.${id}` }, () => {
                void queryClient.invalidateQueries({ queryKey: ['comments', id] });
                void queryClient.invalidateQueries({ queryKey: ['post', id] });
            }).subscribe();
        return () => { void supabase.removeChannel(channel); };
    }, [id]);
    // Keep the feed's own copy in step with the count shown here.
    useEffect(() => { if (post) patchPost(post.id, old => (old.comment_count === post.comment_count ? old : { ...old, comment_count: post.comment_count })); }, [post]);

    const count = (change: number) => patchPost(id, old => ({ ...old, comment_count: Math.max(0, old.comment_count + change) }));
    return (
        <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1, backgroundColor: colors.bg }}>
            <Sky strength={0.45} seed={8} />
            <TopBar title={post?.league.name} right={<MyPoints />} />
            {!post ? (
                <View style={{ padding: 32, gap: 16, alignItems: 'center' }}>
                    {isPending ? <ActivityIndicator color={colors.accent} /> : <><Txt color="muted" style={{ textAlign: 'center' }}>{isError ? 'The post could not be loaded. Check your connection.' : 'This post is gone, or it is in a group you cannot see.'}</Txt>{isError && <Button title="Try again" kind="secondary" onPress={() => void refetch()} />}</>}
                </View>
            ) : (
                <>
                    <ScrollView ref={scroll} keyboardShouldPersistTaps="handled" keyboardDismissMode="interactive" contentContainerStyle={{ paddingHorizontal: 20, paddingTop: 8, paddingBottom: 28, gap: 14 }}>
                        <PostHeader post={post} large onDeleted={goBack} />
                        {post.title && <Txt v="title" accessibilityRole="header">{post.title}</Txt>}
                        {hidden && <HiddenNote what="post" />}
                        <HtmlText html={post.content} large />
                        <PostPhotos images={post.images} by={post.author.name} />
                        <PostActions post={post} onComment={() => scroll.current?.scrollToEnd()} />
                        <Txt v="section" accessibilityRole="header">Comments</Txt>
                        <CommentList target={{ post: id }} live onReply={setReplyTo} onCount={count} />
                    </ScrollView>
                    <CommentBar target={{ post: id }} replyTo={replyTo} onCancelReply={() => setReplyTo(null)} onSent={() => { count(1); setTimeout(() => scroll.current?.scrollToEnd(), 500); }} />
                </>
            )}
        </KeyboardAvoidingView>
    );
}

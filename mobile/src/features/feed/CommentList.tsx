import { useRef, useState } from 'react';
import { ActivityIndicator, Alert, Pressable, StyleSheet, View } from 'react-native';
import { router } from 'expo-router';
import { useQuery } from '@tanstack/react-query';
import { deleteComment, listComments, react, type Comment } from '@/api/feed';
import { queryClient } from '@/api/query';
import { rewardHaptic, tap } from '@/game/haptics';
import { HiddenNote, SafetySheet } from '@/features/safety/SafetySheet';
import { toPlain } from '@/lib/html';
import { ago } from '@/lib/time';
import { lookNow } from '@/game/useRewards';
import { useSession } from '@/session/SessionProvider';
import { FONT } from '@/theme/fonts';
import { useTheme } from '@/theme/ThemeProvider';
import { HONEST } from '@/theme/tokens';
import { Avatar } from '@/ui/Avatar';
import { Button } from '@/ui/Button';
import { Ellipsis, Heart, Trash } from '@/ui/icons';
import { tellRefusal } from '@/ui/refused';
import { SheetItem } from '@/ui/Sheet';
import { Txt } from '@/ui/Txt';
import { thread } from './tree';

export type CommentTarget = { post: string } | { recording: string };
export const commentsKey = (target: CommentTarget) => ['comments', 'post' in target ? target.post : target.recording];

/** Comments and replies, for a post or a lesson. */
export function CommentList({ target, onReply, onCount, live = false }: { target: CommentTarget; onReply: (comment: Comment) => void; onCount?: (change: number) => void; live?: boolean }) {
    const { userId, me } = useSession();
    const { colors } = useTheme();
    const [menu, setMenu] = useState<Comment | null>(null);
    // Kept while the sheet slides away.
    const last = useRef<Comment | null>(null);
    if (menu) last.current = menu;
    const key = commentsKey(target);
    const { data, isPending, isError, refetch } = useQuery({ queryKey: key, queryFn: () => listComments(target, userId!), enabled: Boolean(userId), refetchInterval: live ? false : 60_000 });
    const patch = (id: string, change: (c: Comment) => Comment) => queryClient.setQueryData<Comment[]>(key, old => old?.map(c => (c.id === id ? change(c) : c)));

    const like = (comment: Comment) => {
        if (!userId) return;
        if (comment.liked) tap(); else rewardHaptic(1);
        patch(comment.id, c => ({ ...c, liked: !c.liked, likes: c.likes + (c.liked ? -1 : 1) }));
        react(userId, 'comment', comment.id, 'like').catch(error => { patch(comment.id, () => comment); tellRefusal(error); });
    };
    const remove = (comment: Comment) => {
        setMenu(null);
        const before = queryClient.getQueryData<Comment[]>(key);
        queryClient.setQueryData<Comment[]>(key, old => old?.filter(c => c.id !== comment.id));
        deleteComment(comment.id).then(() => { onCount?.(-1); void queryClient.invalidateQueries({ queryKey: key }); lookNow(); })
            .catch(() => { queryClient.setQueryData(key, before); Alert.alert('The comment was not deleted', 'Check your connection and try again.'); });
    };

    if (isPending) return <ActivityIndicator color={colors.accent} style={{ margin: 24 }} />;
    if (isError) return <View style={{ gap: 12, paddingVertical: 16 }}><Txt color="muted">The comments could not be loaded.</Txt><Button title="Try again" kind="secondary" onPress={() => void refetch()} /></View>;
    if (!data.length) return <Txt color="muted" style={{ paddingVertical: 12 }}>No comments yet. Start the conversation.</Txt>;
    const moderator = ['admin', 'superadmin', 'moderator'].includes(me?.role ?? '');
    return (
        <View>
            {thread(data).map(({ comment, reply }) => (
                <View key={comment.id} style={[styles.row, reply && { paddingLeft: 50 }]}>
                    <Pressable accessibilityRole="button" accessibilityLabel={`${comment.author.name}'s posts`} onPress={() => router.push(`/member/${comment.author.id}`)}><Avatar name={comment.author.name} url={comment.author.avatar_url} size={reply ? 32 : 38} /></Pressable>
                    <View style={{ flex: 1 }}>
                        <Pressable accessibilityHint="Hold for more" onLongPress={() => { tap(); setMenu(comment); }}>
                            <Txt><Txt style={{ fontFamily: FONT.bold }}>{comment.author.name}</Txt><Txt v="small" color="muted">  {ago(comment.created_at)}</Txt></Txt>
                            <Txt style={{ marginTop: 3 }}>{toPlain(comment.content)}</Txt>
                            {comment.hidden_at && <View style={{ marginTop: 8 }}><HiddenNote what="comment" /></View>}
                        </Pressable>
                        <View style={styles.actions}>
                            <Pressable accessibilityRole="button" accessibilityState={{ selected: comment.liked }} accessibilityLabel={`Like, ${comment.likes}`} onPress={() => like(comment)} style={styles.action}>
                                <Heart size={17} strokeWidth={1.8} color={comment.liked ? HONEST.nebulaRose : colors.faint} fill={comment.liked ? HONEST.nebulaRose : 'none'} />
                                {comment.likes > 0 && <Txt v="small" color="muted">{comment.likes}</Txt>}
                            </Pressable>
                            <Pressable accessibilityRole="button" accessibilityLabel={`Reply to ${comment.author.name}`} onPress={() => { tap(); onReply(comment); }} style={styles.action}><Txt v="small" color="muted" style={{ fontFamily: FONT.medium }}>Reply</Txt></Pressable>
                            <Pressable accessibilityRole="button" accessibilityLabel={`More about ${comment.author.name}'s comment`} onPress={() => { tap(); setMenu(comment); }} style={[styles.action, { marginLeft: 'auto', justifyContent: 'center' }]}><Ellipsis size={18} color={colors.faint} /></Pressable>
                        </View>
                    </View>
                </View>
            ))}
            <SafetySheet subject={last.current && { kind: 'comment', id: last.current.id, author: last.current.author }} open={Boolean(menu)} onClose={() => setMenu(null)}>
                {last.current && (last.current.author.id === userId || moderator) && <SheetItem icon={Trash} danger label="Delete comment" onPress={() => menu && remove(menu)} />}
            </SafetySheet>
        </View>
    );
}

const styles = StyleSheet.create({
    row: { flexDirection: 'row', gap: 12, paddingTop: 16 },
    actions: { flexDirection: 'row', gap: 18 },
    action: { flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 44, minWidth: 36 },
});

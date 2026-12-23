import { memo, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { router } from 'expo-router';
import Animated, { useAnimatedStyle, useSharedValue, withSequence, withSpring, withTiming } from 'react-native-reanimated';
import { useStill } from '@/game/settings';
import type { Post, ReactionType } from '@/api/feed';
import { rewardHaptic, tap } from '@/game/haptics';
import { ago } from '@/lib/time';
import { useSession } from '@/session/SessionProvider';
import { FONT } from '@/theme/fonts';
import { useTheme } from '@/theme/ThemeProvider';
import { HONEST, LEAGUES, SPRING_REWARD } from '@/theme/tokens';
import { Avatar } from '@/ui/Avatar';
import { Chip } from '@/ui/Chip';
import { Ellipsis, Heart, MessageCircle, Pin } from '@/ui/icons';
import { IconButton } from '@/ui/IconButton';
import { Sheet } from '@/ui/Sheet';
import { Txt } from '@/ui/Txt';
import { toggleReaction } from './cache';
import { HtmlText } from './HtmlText';
import { PostMenu } from './PostMenu';
import { PostPhotos } from './PostPhotos';
import { REACTIONS, total } from './reactions';

const staff = (role: string | null) => role === 'admin' || role === 'superadmin';

export function PostHeader({ post, large, onDeleted }: { post: Post; large?: boolean; onDeleted?: () => void }) {
    const { colors } = useTheme();
    const [menu, setMenu] = useState(false);
    const dot = LEAGUES[post.league.name as keyof typeof LEAGUES] ?? HONEST.gold;
    return (
        <View style={styles.header}>
            <Pressable accessibilityRole="button" accessibilityLabel={`${post.author.name}'s posts`} onPress={() => router.push(`/member/${post.author.id}`)} style={styles.person}>
                <Avatar name={post.author.name} url={post.author.avatar_url} size={large ? 50 : 46} />
                <View style={{ flex: 1 }}>
                    <Txt v="strong" numberOfLines={1}>{post.author.name}</Txt>
                    <View style={styles.meta}>
                        <View style={{ width: 7, height: 7, borderRadius: 4, backgroundColor: dot }} />
                        <Txt v="small" color="muted" numberOfLines={1} style={{ fontSize: 13, flexShrink: 1 }}>{post.league.name}{staff(post.author.role) ? ', admin' : ''}, {ago(post.created_at)}{post.is_edited ? ', edited' : ''}</Txt>
                    </View>
                </View>
            </Pressable>
            {post.is_pinned && <View style={styles.meta}><Pin size={14} color={colors.accentText} /><Txt v="small" color="accentText" style={{ fontSize: 13 }}>Pinned</Txt></View>}
            <IconButton icon={Ellipsis} label="More" color={colors.faint} size={21} onPress={() => setMenu(true)} />
            <PostMenu post={post} open={menu} onClose={() => setMenu(false)} onDeleted={onDeleted} />
        </View>
    );
}

/** Heart to like, hold it for the other reactions, and the comments. */
export function PostActions({ post, onComment }: { post: Post; onComment: () => void }) {
    const { colors } = useTheme();
    const { userId } = useSession();
    const still = useStill();
    const [picking, setPicking] = useState(false);
    const beat = useSharedValue(1);
    const pop = useAnimatedStyle(() => ({ transform: [{ scale: beat.value }] }));
    const count = total(post.reactions);
    const mine = REACTIONS.find(item => item.type === post.my_reaction);
    const choose = (type: ReactionType) => {
        if (!userId) return;
        const adding = post.my_reaction !== type;
        if (adding) { rewardHaptic(1); if (!still) beat.value = withSequence(withTiming(1.35, { duration: 90 }), withSpring(1, SPRING_REWARD)); } else tap();
        void toggleReaction(post, userId, type);
    };
    return (
        <View style={styles.actions}>
            <Pressable
                accessibilityRole="button"
                accessibilityLabel={mine ? `You reacted with ${mine.label}. ${count} in all` : `Like. ${count} reactions`}
                accessibilityHint="Hold for more reactions"
                accessibilityActions={[{ name: 'activate' }, { name: 'longpress', label: 'More reactions' }]}
                onAccessibilityAction={event => (event.nativeEvent.actionName === 'longpress' ? setPicking(true) : choose(post.my_reaction ?? 'like'))}
                onPress={() => choose(post.my_reaction ?? 'like')}
                onLongPress={() => { tap(); setPicking(true); }}
                style={styles.action}
            >
                <Animated.View style={pop}><Heart size={22} strokeWidth={1.7} color={mine ? HONEST.nebulaRose : colors.muted} fill={mine ? HONEST.nebulaRose : 'none'} /></Animated.View>
                <Txt v="small" color="muted" style={styles.count}>{count}{mine && mine.type !== 'like' ? `  ${mine.label}` : ''}</Txt>
            </Pressable>
            <Pressable accessibilityRole="button" accessibilityLabel={`${post.comment_count} comments`} onPress={onComment} style={styles.action}>
                <MessageCircle size={22} strokeWidth={1.7} color={colors.muted} />
                <Txt v="small" color="muted" style={styles.count}>{post.comment_count}</Txt>
            </Pressable>
            <Sheet open={picking} onClose={() => setPicking(false)}>
                <Txt v="section" style={{ marginBottom: 14 }}>React</Txt>
                <View style={styles.chips}>{REACTIONS.map(item => <Chip key={item.type} label={`${item.label}${post.reactions[item.type] ? `  ${post.reactions[item.type]}` : ''}`} selected={post.my_reaction === item.type} onPress={() => { choose(item.type); setPicking(false); }} />)}</View>
            </Sheet>
        </View>
    );
}

export const PostCard = memo(function PostCard({ post }: { post: Post }) {
    const { colors } = useTheme();
    const open = () => router.push(`/post/${post.id}`);
    return (
        <View style={[styles.card, { borderColor: colors.border }]}>
            <PostHeader post={post} />
            <Pressable accessibilityRole="button" accessibilityHint="Opens the post" onPress={open} style={{ gap: 8 }}>
                {post.title && <Txt v="section">{post.title}</Txt>}
                <HtmlText html={post.content} max={320} />
            </Pressable>
            <PostPhotos images={post.images} by={post.author.name} />
            <PostActions post={post} onComment={open} />
        </View>
    );
});

const styles = StyleSheet.create({
    card: { paddingHorizontal: 20, paddingTop: 18, paddingBottom: 8, gap: 12, borderBottomWidth: StyleSheet.hairlineWidth },
    header: { flexDirection: 'row', alignItems: 'center', gap: 8, marginRight: -12 },
    person: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 48 },
    meta: { flexDirection: 'row', alignItems: 'center', gap: 6 },
    actions: { flexDirection: 'row', gap: 22 },
    action: { flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 46, minWidth: 44 },
    count: { fontFamily: FONT.medium, fontVariant: ['tabular-nums'] },
    chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
});

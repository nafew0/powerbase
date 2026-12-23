import { useState } from 'react';
import { SafetySheet } from '@/features/safety/SafetySheet';
import { FORMER_MEMBER } from '@/features/safety/people';
import { View } from 'react-native';
import { router } from 'expo-router';
import { useQuery } from '@tanstack/react-query';
import { deletePost, isFollowing, setFollowing, type Post } from '@/api/feed';
import { queryClient } from '@/api/query';
import { lookNow } from '@/game/useRewards';
import { useSession } from '@/session/SessionProvider';
import { Button } from '@/ui/Button';
import { ErrorText } from '@/ui/ErrorText';
import { Pencil, Trash, UserPlus } from '@/ui/icons';
import { tellRefusal } from '@/ui/refused';
import { SheetItem } from '@/ui/Sheet';
import { Txt } from '@/ui/Txt';
import { removePost } from './cache';

/** Edit and delete for your own posts; follow, report and block for others. */
export function PostMenu({ post, open, onClose, onDeleted }: { post: Post; open: boolean; onClose: () => void; onDeleted?: () => void }) {
    const { userId, me } = useSession();
    const [confirm, setConfirm] = useState(false);
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const mine = post.author.id === userId;
    const moderator = ['admin', 'superadmin', 'moderator'].includes(me?.role ?? '');
    const key = ['following', post.author.id];
    const { data: following } = useQuery({ queryKey: key, queryFn: () => isFollowing(userId!, post.author.id), enabled: open && !mine && Boolean(userId) });
    const close = () => { setConfirm(false); setError(null); onClose(); };

    async function remove() {
        setBusy(true);
        setError(null);
        try {
            await deletePost(post.id);
            close();
            onDeleted?.();
            removePost(post.id);
            lookNow();
        } catch { setError('The post could not be deleted. Check your connection and try again.'); } finally { setBusy(false); }
    }

    return (
        <SafetySheet subject={{ kind: 'post', id: post.id, author: post.author }} open={open} onClose={close} onBlocked={onDeleted} panel={confirm ? (
                <View style={{ gap: 12 }}>
                    <Txt v="section">Delete this post?</Txt>
                    <Txt color="muted">Its comments and photos go too. The points it earned are taken back, and a streak that counts on it can get shorter.</Txt>
                    <ErrorText>{error}</ErrorText>
                    <Button title="Delete post" busy={busy} onPress={() => void remove()} />
                    <Button title="Keep it" kind="secondary" onPress={close} />
                </View>
            ) : undefined}>
                    {mine && <SheetItem icon={Pencil} label="Edit post" onPress={() => { close(); router.push({ pathname: '/compose', params: { edit: post.id } }); }} />}
                    {(mine || moderator) && <SheetItem icon={Trash} label="Delete post" danger onPress={() => setConfirm(true)} />}
                    {!mine && post.author.username !== FORMER_MEMBER && <SheetItem icon={UserPlus} label={following ? `Stop following ${post.author.name}` : `Follow ${post.author.name}`} onPress={() => {
                        if (!userId) return;
                        queryClient.setQueryData(key, !following);
                        setFollowing(userId, post.author.id, !following).catch(error => { queryClient.setQueryData(key, following); tellRefusal(error); });
                        close();
                    }} />}
        </SafetySheet>
    );
}

import { useState } from 'react';
import { View } from 'react-native';
import { router } from 'expo-router';
import { useQuery } from '@tanstack/react-query';
import { deletePost, isFollowing, setFollowing, type Post } from '@/api/feed';
import { queryClient } from '@/api/query';
import { useSession } from '@/session/SessionProvider';
import { Button } from '@/ui/Button';
import { ErrorText } from '@/ui/ErrorText';
import { Pencil, Trash, UserPlus } from '@/ui/icons';
import { Sheet, SheetItem } from '@/ui/Sheet';
import { Txt } from '@/ui/Txt';
import { removePost } from './cache';

/** Edit and delete for your own posts, follow for others. Reporting joins in M8. */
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
            void queryClient.invalidateQueries({ queryKey: ['points'] });
        } catch { setError('The post could not be deleted. Check your connection and try again.'); } finally { setBusy(false); }
    }

    return (
        <Sheet open={open} onClose={close}>
            {confirm ? (
                <View style={{ gap: 12 }}>
                    <Txt v="section">Delete this post?</Txt>
                    <Txt color="muted">Its comments and photos go too. The points it earned are taken back, and a streak that counts on it can get shorter.</Txt>
                    <ErrorText>{error}</ErrorText>
                    <Button title="Delete post" busy={busy} onPress={() => void remove()} />
                    <Button title="Keep it" kind="secondary" onPress={close} />
                </View>
            ) : (
                <>
                    {mine && <SheetItem icon={Pencil} label="Edit post" onPress={() => { close(); router.push({ pathname: '/compose', params: { edit: post.id } }); }} />}
                    {(mine || moderator) && <SheetItem icon={Trash} label="Delete post" danger onPress={() => setConfirm(true)} />}
                    {!mine && <SheetItem icon={UserPlus} label={following ? `Stop following ${post.author.name}` : `Follow ${post.author.name}`} onPress={() => {
                        if (!userId) return;
                        queryClient.setQueryData(key, !following);
                        setFollowing(userId, post.author.id, !following).catch(() => queryClient.setQueryData(key, following));
                        close();
                    }} />}
                </>
            )}
        </Sheet>
    );
}

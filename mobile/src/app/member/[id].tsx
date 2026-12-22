import { ActivityIndicator, View } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { useQuery } from '@tanstack/react-query';
import { isFollowing, setFollowing } from '@/api/feed';
import { memberPage } from '@/api/members';
import { queryClient } from '@/api/query';
import { Feed } from '@/features/feed/Feed';
import { useSession } from '@/session/SessionProvider';
import { useTheme } from '@/theme/ThemeProvider';
import { Avatar } from '@/ui/Avatar';
import { Button } from '@/ui/Button';
import { Sky } from '@/ui/Sky';
import { TopBar } from '@/ui/TopBar';
import { Txt } from '@/ui/Txt';

/** Who someone is and what they wrote. The full business profile replaces this in M5. */
export default function Member() {
    const { id } = useLocalSearchParams<{ id: string }>();
    const { userId } = useSession();
    const { colors } = useTheme();
    const key = ['following', id];
    const { data: member, isPending } = useQuery({ queryKey: ['member', id], queryFn: () => memberPage(id) });
    const { data: following } = useQuery({ queryKey: key, queryFn: () => isFollowing(userId!, id), enabled: Boolean(userId) && userId !== id });
    const follow = () => {
        if (!userId) return;
        queryClient.setQueryData(key, !following);
        setFollowing(userId, id, !following).catch(() => queryClient.setQueryData(key, following));
    };
    return (
        <View style={{ flex: 1, backgroundColor: colors.bg }}>
            <Sky strength={0.8} seed={44} />
            <TopBar />
            {!member ? <View style={{ padding: 32 }}>{isPending ? <ActivityIndicator color={colors.accent} /> : <Txt color="muted">This member is no longer here.</Txt>}</View> : (
                <Feed author={id} empty={`${member.name} has not posted yet.`} header={
                    <View style={{ alignItems: 'center', gap: 10, padding: 20 }}>
                        <Avatar name={member.name} url={member.avatar_url} size={116} />
                        <Txt v="title" accessibilityRole="header" style={{ textAlign: 'center' }}>{member.name}</Txt>
                        {member.bio && <Txt color="muted" style={{ textAlign: 'center' }}>{member.bio}</Txt>}
                        {userId !== id && following !== undefined && <View style={{ alignSelf: 'stretch', marginTop: 8 }}><Button title={following ? 'Following' : 'Follow'} kind={following ? 'secondary' : 'primary'} onPress={follow} /></View>}
                    </View>
                } />
            )}
        </View>
    );
}

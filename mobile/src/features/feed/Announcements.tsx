import { StyleSheet, View } from 'react-native';
import { useQuery } from '@tanstack/react-query';
import { announcements, dismissAnnouncement, type Announcement } from '@/api/feed';
import { queryClient } from '@/api/query';
import { toPlain } from '@/lib/html';
import { useSession } from '@/session/SessionProvider';
import { useTheme } from '@/theme/ThemeProvider';
import { HONEST } from '@/theme/tokens';
import { X } from '@/ui/icons';
import { IconButton } from '@/ui/IconButton';
import { Txt } from '@/ui/Txt';

/** What the admins want everyone to read. */
export function Announcements() {
    const { userId } = useSession();
    const { colors } = useTheme();
    const { data } = useQuery({ queryKey: ['announcements'], queryFn: () => announcements(userId!), enabled: Boolean(userId), staleTime: 5 * 60_000 });
    const dismiss = (item: Announcement) => {
        queryClient.setQueryData<Announcement[]>(['announcements'], old => old?.filter(other => other.id !== item.id));
        if (userId) dismissAnnouncement(item.id, userId).catch(() => void queryClient.invalidateQueries({ queryKey: ['announcements'] }));
    };
    return data?.map(item => (
        <View key={item.id} style={[styles.card, { backgroundColor: colors.surface }]}>
            <View style={{ flex: 1, gap: 4 }}><Txt v="strong">{item.title}</Txt><Txt color="muted">{toPlain(item.content)}</Txt></View>
            {item.is_dismissible !== false && <IconButton icon={X} size={19} label={`Hide "${item.title}"`} color={colors.faint} onPress={() => dismiss(item)} />}
        </View>
    )) ?? null;
}

const styles = StyleSheet.create({ card: { flexDirection: 'row', marginHorizontal: 16, padding: 16, paddingRight: 6, borderRadius: 20, borderWidth: 1, borderColor: `${HONEST.gold}59` } });

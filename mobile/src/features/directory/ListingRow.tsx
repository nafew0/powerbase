import { Pressable, StyleSheet, View } from 'react-native';
import { router } from 'expo-router';
import type { DirectoryRow, Listing } from '@/api/business';
import { toggleStar } from '@/features/contacts/useStar';
import { Marks } from '@/features/profile/Marks';
import { useTheme } from '@/theme/ThemeProvider';
import { HONEST } from '@/theme/tokens';
import { Avatar } from '@/ui/Avatar';
import { Star } from '@/ui/icons';
import { Txt } from '@/ui/Txt';

export const place = (of: Pick<Listing, 'trade' | 'area'>) => [of.trade, of.area].filter(Boolean).join(', ');
const says = (of: Listing) => [of.badges.length ? 'badge holder' : '', of.verified ? 'verified' : '', of.invited ? 'invited' : ''].filter(Boolean).join(', ');

/** One member in the list: who, what they offer, where, and the star. */
export function ListingRow({ row }: { row: DirectoryRow }) {
    const { colors } = useTheme();
    return (
        <View style={[styles.row, { borderColor: colors.border }]}>
            <Pressable accessibilityRole="button" accessibilityLabel={[row.display_name, says(row), row.headline, place(row)].filter(Boolean).join('. ')} onPress={() => router.push(`/member/${row.user_id}`)} style={({ pressed }) => [styles.person, { opacity: pressed ? 0.6 : 1 }]}>
                <Avatar name={row.display_name} url={row.avatar_url} size={52} />
                <View style={{ flex: 1, gap: 1 }}>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}><Txt v="strong" numberOfLines={1} style={{ flexShrink: 1 }}>{row.display_name}</Txt><Marks of={row} /></View>
                    {row.headline && <Txt v="small" numberOfLines={1}>{row.headline}</Txt>}
                    <Txt v="small" color="muted" numberOfLines={1} style={{ fontSize: 13 }}>{place(row)}</Txt>
                </View>
            </Pressable>
            <Pressable accessibilityRole="button" accessibilityLabel={`Save ${row.display_name}`} accessibilityState={{ selected: row.saved }} onPress={() => toggleStar({ user_id: row.user_id, name: row.display_name, saved: row.saved })} style={styles.star}>
                <Star size={24} strokeWidth={1.6} color={row.saved ? HONEST.gold : colors.faint} fill={row.saved ? HONEST.gold : 'none'} />
            </Pressable>
        </View>
    );
}

const styles = StyleSheet.create({
    row: { flexDirection: 'row', alignItems: 'center', gap: 6, borderBottomWidth: StyleSheet.hairlineWidth },
    person: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 14, minHeight: 84, paddingVertical: 12 },
    star: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center', marginRight: -10 },
});

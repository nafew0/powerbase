import { StyleSheet, View } from 'react-native';
import { useQuery } from '@tanstack/react-query';
import { myAchievements } from '@/api/game';
import { ACHIEVEMENT_COPY } from '@/game/shared/copy';
import { shelf } from '@/game/shared/badges';
import { Badge } from '@/ui/Badge';
import { Txt } from '@/ui/Txt';

/** Badges won, then up to three still worth going for. */
export function BadgeShelf({ userId, weekOne, version }: { userId: string; weekOne: boolean; version: unknown }) {
    const { data } = useQuery({ queryKey: ['achievements', userId, version], queryFn: () => myAchievements(userId), placeholderData: old => old });
    if (!data) return null;
    return (
        <View style={{ gap: 16 }}>
            <Txt v="section" accessibilityRole="header">Badges</Txt>
            <View style={styles.grid}>
                {shelf(data, weekOne).map(({ key, count }) => {
                    const { title, badge } = ACHIEVEMENT_COPY[key];
                    return (
                        <View key={key} accessible accessibilityLabel={`${title}${count > 1 ? `, ${count} times` : count ? '' : ', not yet'}`} style={styles.item}>
                            <View style={{ opacity: count ? 1 : 0.28 }}><Badge kind={badge} size={68} /></View>
                            <Txt v="small" color={count ? 'text' : 'faint'} style={{ textAlign: 'center', fontSize: 13, lineHeight: 17 }}>{title}{count > 1 ? ` ×${count}` : ''}</Txt>
                        </View>
                    );
                })}
            </View>
        </View>
    );
}

const styles = StyleSheet.create({ grid: { flexDirection: 'row', flexWrap: 'wrap', rowGap: 20 }, item: { width: '33.33%', alignItems: 'center', gap: 8, paddingHorizontal: 6 } });

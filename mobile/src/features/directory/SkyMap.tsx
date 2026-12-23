import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { router } from 'expo-router';
import Animated, { useAnimatedStyle, withSpring } from 'react-native-reanimated';
import { useStill } from '@/game/settings';
import Svg, { Circle } from 'react-native-svg';
import type { DirectoryRow } from '@/api/business';
import { places, SKY, type Place } from '@/features/contacts/sky';
import { Marks } from '@/features/profile/Marks';
import { tap } from '@/game/haptics';
import { FONT } from '@/theme/fonts';
import { useTheme } from '@/theme/ThemeProvider';
import { HONEST, SPRING_REWARD } from '@/theme/tokens';
import { Avatar } from '@/ui/Avatar';
import { ChevronRight } from '@/ui/icons';
import { Txt } from '@/ui/Txt';
import { place } from './ListingRow';

function PersonStar({ row, at, scale, on, onPress }: { row: DirectoryRow; at: Place; scale: number; on: boolean; onPress: () => void }) {
    const { colors } = useTheme();
    const still = useStill();
    const size = 50 * Math.max(0.8, scale);
    const grow = useAnimatedStyle(() => ({ transform: [{ scale: still ? 1 : withSpring(on ? 1.16 : 0.94, SPRING_REWARD) }] }));
    return (
        <Animated.View style={[{ position: 'absolute', left: at.x - 46, top: at.y - size / 2, width: 92 }, grow]}>
            <Pressable accessibilityRole="button" accessibilityState={{ selected: on }} accessibilityLabel={`${row.display_name}, ${place(row)}`} onPress={onPress} style={{ alignItems: 'center', gap: 3 }}>
                <Avatar name={row.display_name} url={row.avatar_url} size={size} />
                <Txt numberOfLines={1} maxFontSizeMultiplier={1.2} style={{ fontFamily: FONT.medium, fontSize: 12, lineHeight: 16, color: on ? colors.accentText : colors.muted }}>{row.display_name.split(' ')[0]}</Txt>
            </Pressable>
        </Animated.View>
    );
}

/** The best matches as planets around you. The list has everyone. */
export function SkyMap({ rows, me, bottom }: { rows: DirectoryRow[]; me: { name: string; url: string | null }; bottom: number }) {
    const { colors } = useTheme();
    const [room, setRoom] = useState<{ width: number; height: number } | null>(null);
    const [picked, setPicked] = useState<string | null>(null);
    const people = rows.slice(0, SKY.most);
    const chosen = people.find(row => row.user_id === picked) ?? people[0];
    const map = room && places(people.length, room.width, room.height);
    return (
        <View style={{ flex: 1, paddingBottom: bottom }}>
            <View style={{ flex: 1 }} onLayout={event => setRoom({ width: event.nativeEvent.layout.width, height: event.nativeEvent.layout.height })}>
                {map && room && <>
                    <Svg width={room.width} height={room.height} style={StyleSheet.absoluteFill}>
                        {SKY.rings.map((r, i) => <Circle key={r} cx={map.middle.x} cy={map.middle.y} r={r * map.scale} fill="none" stroke={HONEST.gold} strokeOpacity={[0.4, 0.24, 0.14][i]} strokeDasharray={i === 2 ? [2, 7] : undefined} />)}
                    </Svg>
                    <View style={{ position: 'absolute', left: map.middle.x - 22, top: map.middle.y - 22 }}><Avatar name={me.name} url={me.url} size={44} /></View>
                    {people.map((row, i) => <PersonStar key={row.user_id} row={row} at={map.at[i]} scale={map.scale} on={row === chosen} onPress={() => { tap(); setPicked(row.user_id); }} />)}
                </>}
            </View>
            {chosen && (
                <Pressable accessibilityRole="button" accessibilityLabel={`Open ${chosen.display_name}'s profile`} onPress={() => router.push(`/member/${chosen.user_id}`)} style={({ pressed }) => [styles.card, { backgroundColor: colors.surface, opacity: pressed ? 0.8 : 1 }]}>
                    <Avatar name={chosen.display_name} url={chosen.avatar_url} size={56} />
                    <View style={{ flex: 1, gap: 2 }}>
                        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}><Txt v="strong" numberOfLines={1} style={{ flexShrink: 1 }}>{chosen.display_name}</Txt><Marks of={chosen} size={22} /></View>
                        {chosen.headline && <Txt v="small" color="muted" numberOfLines={1}>{chosen.headline}</Txt>}
                        <Txt v="small" color="accentText" numberOfLines={1} style={{ fontSize: 13 }}>{place(chosen)}</Txt>
                    </View>
                    <ChevronRight size={22} color={colors.faint} />
                </Pressable>
            )}
        </View>
    );
}

const styles = StyleSheet.create({ card: { flexDirection: 'row', alignItems: 'center', gap: 14, marginHorizontal: 16, padding: 16, borderRadius: 24, borderWidth: 1, borderColor: `${HONEST.gold}66` } });

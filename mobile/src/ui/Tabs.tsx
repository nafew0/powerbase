import { Pressable, StyleSheet, View } from 'react-native';
import Animated, { Easing, useAnimatedStyle, withTiming } from 'react-native-reanimated';
import { useStill } from '@/game/settings';
import { tap } from '@/game/haptics';
import { FONT } from '@/theme/fonts';
import { useTheme } from '@/theme/ThemeProvider';
import { EASE_OUT, HONEST } from '@/theme/tokens';
import { Txt } from './Txt';

function Tab({ label, on, onPress }: { label: string; on: boolean; onPress: () => void }) {
    const still = useStill();
    const line = useAnimatedStyle(() => ({ transform: [{ scaleX: still ? Number(on) : withTiming(Number(on), { duration: 400, easing: Easing.bezier(...EASE_OUT) }) }] }));
    return (
        <Pressable accessibilityRole="tab" accessibilityState={{ selected: on }} onPress={() => { tap(); onPress(); }} style={styles.tab}>
            <Txt v="strong" color={on ? 'text' : 'muted'} style={{ fontFamily: on ? FONT.bold : FONT.medium }}>{label}</Txt>
            <Animated.View style={[styles.line, line]} />
        </Pressable>
    );
}

/** Sections inside one page. The gold line grows under the chosen one. */
export function Tabs<T extends string>({ items, value, onChange }: { items: readonly T[]; value: T; onChange: (item: T) => void }) {
    const { colors } = useTheme();
    return <View accessibilityRole="tablist" style={[styles.row, { borderColor: colors.border }]}>{items.map(item => <Tab key={item} label={item} on={item === value} onPress={() => onChange(item)} />)}</View>;
}

const styles = StyleSheet.create({
    row: { flexDirection: 'row', gap: 24, paddingHorizontal: 20, borderBottomWidth: StyleSheet.hairlineWidth },
    tab: { minHeight: 46, justifyContent: 'center' },
    line: { position: 'absolute', left: 0, right: 0, bottom: 0, height: 3, borderRadius: 3, backgroundColor: HONEST.gold, transformOrigin: 'left' },
});

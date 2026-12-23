import { Pressable, StyleSheet, View } from 'react-native';
import { tap } from '@/game/haptics';
import { useTheme } from '@/theme/ThemeProvider';
import { Txt } from './Txt';

/** One answer of several, with a round mark. */
export function Choice({ label, on, onPress }: { label: string; on: boolean; onPress: () => void }) {
    const { colors } = useTheme();
    return (
        <Pressable accessibilityRole="radio" accessibilityState={{ checked: on }} onPress={() => { tap(); onPress(); }} style={styles.row}>
            <View style={[styles.circle, { borderColor: on ? colors.accent : colors.faint }]}>{on && <View style={[styles.dot, { backgroundColor: colors.accent }]} />}</View>
            <Txt v="lead" style={{ flex: 1 }}>{label}</Txt>
        </Pressable>
    );
}

const styles = StyleSheet.create({
    row: { flexDirection: 'row', alignItems: 'center', gap: 14, minHeight: 50 },
    circle: { width: 24, height: 24, borderRadius: 12, borderWidth: 1.5, alignItems: 'center', justifyContent: 'center' },
    dot: { width: 12, height: 12, borderRadius: 6 },
});

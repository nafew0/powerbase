import { Pressable, StyleSheet } from 'react-native';
import { tap } from '@/game/haptics';
import { useTheme } from '@/theme/ThemeProvider';
import { ChevronRight, type LucideIcon } from './icons';
import { Txt } from './Txt';

/** One place to go, in a list of places. */
export function MenuRow({ icon: Icon, label, danger, onPress }: { icon: LucideIcon; label: string; danger?: boolean; onPress: () => void }) {
    const { colors } = useTheme();
    return (
        <Pressable accessibilityRole="button" onPress={() => { tap(); onPress(); }} style={({ pressed }) => [styles.row, { borderColor: colors.border, opacity: pressed ? 0.6 : 1 }]}>
            <Icon size={22} strokeWidth={1.6} color={danger ? colors.error : colors.accentText} />
            <Txt v="strong" style={{ flex: 1, color: danger ? colors.error : colors.text }}>{label}</Txt>
            <ChevronRight size={20} color={colors.faint} />
        </Pressable>
    );
}

const styles = StyleSheet.create({ row: { flexDirection: 'row', alignItems: 'center', gap: 16, minHeight: 60, borderBottomWidth: StyleSheet.hairlineWidth } });

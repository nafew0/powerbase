import { Pressable, StyleSheet } from 'react-native';
import { tap } from '@/game/haptics';
import { FONT } from '@/theme/fonts';
import { useTheme } from '@/theme/ThemeProvider';
import { HONEST } from '@/theme/tokens';
import { Txt } from './Txt';

/** A choice in a row of choices. */
export function Chip({ label, selected, onPress }: { label: string; selected: boolean; onPress: () => void }) {
    const { colors } = useTheme();
    return (
        <Pressable
            accessibilityRole="button"
            accessibilityState={{ selected }}
            onPress={() => { tap(); onPress(); }}
            style={({ pressed }) => [styles.chip, { opacity: pressed ? 0.7 : 1, borderColor: selected ? HONEST.gold : colors.border, backgroundColor: selected ? `${HONEST.gold}2e` : colors.surface }]}
        >
            <Txt v="small" color={selected ? 'accentText' : 'muted'} style={{ fontFamily: FONT.medium }}>{label}</Txt>
        </Pressable>
    );
}

const styles = StyleSheet.create({ chip: { minHeight: 44, justifyContent: 'center', paddingHorizontal: 16, borderRadius: 22, borderWidth: 1 } });

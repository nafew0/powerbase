import type { ReactNode } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View, type PressableProps } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { FONT } from '@/theme/fonts';
import { useTheme } from '@/theme/ThemeProvider';
import { HONEST, RADIUS } from '@/theme/tokens';
import { tap } from '@/game/haptics';

interface ButtonProps extends Omit<PressableProps, 'children' | 'style'> {
    title: string;
    kind?: 'primary' | 'secondary' | 'ghost' | 'danger';
    icon?: ReactNode;
    /** Shows a spinner and ignores taps. */
    busy?: boolean;
}

export function Button({ title, kind = 'primary', icon, busy = false, onPress, disabled, ...props }: ButtonProps) {
    const { colors, mode } = useTheme();
    const primary = kind === 'primary';
    const ink = primary ? colors.onAccent : kind === 'danger' ? HONEST.void : kind === 'ghost' ? colors.muted : colors.accentText;
    return (
        <Pressable
            accessibilityRole="button"
            {...props}
            disabled={disabled || busy}
            accessibilityState={{ disabled: Boolean(disabled), busy }}
            onPress={event => { tap(); onPress?.(event); }}
            style={({ pressed }) => [
                styles.box,
                primary && { backgroundColor: colors.accent },
                kind === 'danger' && { backgroundColor: HONEST.danger },
                kind === 'secondary' && { borderWidth: 1, borderColor: `${HONEST.gold}73` },
                { opacity: disabled ? 0.45 : 1, transform: [{ scale: pressed ? 0.97 : 1 }] },
            ]}
        >
            {primary && mode === 'night' && <LinearGradient colors={[HONEST.gold, HONEST.goldLight, HONEST.gold]} locations={[0, 0.55, 1]} start={{ x: 0, y: 0.4 }} end={{ x: 1, y: 0.6 }} style={StyleSheet.absoluteFill} />}
            <View style={styles.row}>
                {busy ? <ActivityIndicator color={ink} /> : icon}
                <Text maxFontSizeMultiplier={1.4} style={[styles.label, { color: ink }]}>{title}</Text>
            </View>
        </Pressable>
    );
}

const styles = StyleSheet.create({
    box: { minHeight: 56, borderRadius: RADIUS.input, justifyContent: 'center', overflow: 'hidden' },
    row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, paddingHorizontal: 20, paddingVertical: 14 },
    label: { fontFamily: FONT.button, fontSize: 15, letterSpacing: 0.9, textTransform: 'uppercase', textAlign: 'center' },
});

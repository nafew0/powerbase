import { useRef, type ComponentRef } from 'react';
import { Pressable, StyleSheet, TextInput, View } from 'react-native';
import { FONT } from '@/theme/fonts';
import { useTheme } from '@/theme/ThemeProvider';
import { HONEST } from '@/theme/tokens';
import { Txt } from '@/ui/Txt';

/** Six boxes over one hidden input, so paste and code suggestions work. */
export function CodeInput({ value, onChange, label, done }: { value: string; onChange: (code: string) => void; label: string; done: boolean }) {
    const { colors, mode } = useTheme();
    const input = useRef<ComponentRef<typeof TextInput>>(null);
    return (
        <Pressable accessible={false} onPress={() => input.current?.focus()} style={{ gap: 8 }}>
            <Txt v="small" style={{ fontFamily: FONT.bold }}>{label}</Txt>
            <View>
                <View style={styles.row} aria-hidden accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
                    {Array.from({ length: 6 }, (_, i) => (
                        <View key={i} style={[styles.box, { backgroundColor: colors.surface, borderColor: done ? HONEST.success : i === value.length ? colors.accent : colors.border }]}>
                            <Txt v="section" color="accentText" maxFontSizeMultiplier={1}>{value[i] ?? ''}</Txt>
                        </View>
                    ))}
                </View>
                <TextInput
                    ref={input}
                    accessibilityLabel={label}
                    value={value}
                    onChangeText={text => onChange(text.replace(/\D/g, '').slice(0, 6))}
                    keyboardType="number-pad"
                    keyboardAppearance={mode === 'night' ? 'dark' : 'light'}
                    textContentType="oneTimeCode"
                    autoComplete="one-time-code"
                    autoFocus
                    caretHidden
                    style={styles.input}
                />
            </View>
        </Pressable>
    );
}

const styles = StyleSheet.create({
    row: { flexDirection: 'row', gap: 8 },
    box: { flex: 1, height: 64, borderRadius: 14, borderWidth: 1.5, alignItems: 'center', justifyContent: 'center' },
    input: { ...StyleSheet.absoluteFill, opacity: 0.02, color: 'transparent' },
});

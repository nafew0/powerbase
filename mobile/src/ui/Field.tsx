import { useState, type ComponentRef, type Ref } from 'react';
import { StyleSheet, TextInput, View, type TextInputProps } from 'react-native';
import { FONT } from '@/theme/fonts';
import { useTheme } from '@/theme/ThemeProvider';
import { RADIUS } from '@/theme/tokens';
import { Txt } from './Txt';
import { useOwnText } from './useOwnText';

interface FieldProps extends TextInputProps {
    label: string;
    hint?: string;
    ref?: Ref<ComponentRef<typeof TextInput>>;
}

export function Field({ label, hint, style, multiline, onFocus, onBlur, ref, value, onChangeText, ...props }: FieldProps) {
    const { key, ...own } = useOwnText(value, onChangeText);
    const { colors, mode } = useTheme();
    const [focused, setFocused] = useState(false);
    return (
        <View style={{ gap: 8 }}>
            <Txt v="small" style={{ fontFamily: FONT.bold }}>{label}</Txt>
            <TextInput
                key={key}
                {...own}
                ref={ref}
                accessibilityLabel={label}
                placeholderTextColor={colors.faint}
                keyboardAppearance={mode === 'night' ? 'dark' : 'light'}
                selectionColor={colors.accent}
                multiline={multiline}
                maxFontSizeMultiplier={1.5}
                {...props}
                onFocus={event => { setFocused(true); onFocus?.(event); }}
                onBlur={event => { setFocused(false); onBlur?.(event); }}
                style={[styles.input, multiline && styles.tall, { color: colors.text, backgroundColor: colors.surface, borderColor: focused ? colors.accent : colors.border }, style]}
            />
            {hint && <Txt v="small" color="muted">{hint}</Txt>}
        </View>
    );
}

const styles = StyleSheet.create({
    input: { minHeight: 56, borderRadius: RADIUS.input, borderWidth: 1, paddingHorizontal: 16, paddingVertical: 12, fontFamily: FONT.body, fontSize: 17 },
    tall: { minHeight: 132, textAlignVertical: 'top', lineHeight: 25, paddingTop: 14 },
});

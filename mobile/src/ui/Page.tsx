import type { ReactNode } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '@/theme/ThemeProvider';
import { ChevronLeft } from './icons';
import { Sky } from './Sky';
import { Txt } from './Txt';

interface PageProps {
    onBack?: () => void;
    /** Small text or controls at the right of the top row. */
    right?: ReactNode;
    /** Fixed under the top row. */
    top?: ReactNode;
    /** Fixed at the bottom, above the keyboard. */
    footer?: ReactNode;
    seed?: number;
    children: ReactNode;
}

/** A full-screen page outside the tabs. The footer stays above the keyboard. */
export function Page({ onBack, right, top, footer, seed, children }: PageProps) {
    const { colors } = useTheme();
    const insets = useSafeAreaInsets();
    return (
        <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1, backgroundColor: colors.bg }}>
            <Sky strength={0.8} seed={seed} />
            <View style={[styles.top, { paddingTop: insets.top + 4 }]}>
                {onBack ? (
                    <Pressable accessibilityRole="button" accessibilityLabel="Back" onPress={onBack} hitSlop={6} style={styles.back}>
                        <ChevronLeft size={26} color={colors.accentText} />
                    </Pressable>
                ) : <View style={styles.back} />}
                {typeof right === 'string' ? <Txt v="small" color="muted" style={{ paddingRight: 16, fontVariant: ['tabular-nums'] }}>{right}</Txt> : right}
            </View>
            {top}
            <ScrollView keyboardShouldPersistTaps="handled" keyboardDismissMode="interactive" contentContainerStyle={styles.body} style={{ flex: 1 }}>{children}</ScrollView>
            {footer && <View style={[styles.footer, { paddingBottom: Math.max(insets.bottom, 12) + 8 }]}>{footer}</View>}
        </KeyboardAvoidingView>
    );
}

const styles = StyleSheet.create({
    top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 8, minHeight: 48 },
    back: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
    body: { paddingHorizontal: 24, paddingTop: 20, paddingBottom: 28, gap: 18 },
    footer: { paddingHorizontal: 24, paddingTop: 10, gap: 10 },
});

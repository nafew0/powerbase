import { useEffect, type ReactNode } from 'react';
import { Keyboard, Modal, Platform, Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { tap } from '@/game/haptics';
import { useTheme } from '@/theme/ThemeProvider';
import { HONEST, RADIUS } from '@/theme/tokens';
import type { LucideIcon } from './icons';
import { Txt } from './Txt';
import { useKeyboardHeight } from './useKeyboardHeight';

/** Choices that slide up from the bottom. Tap outside to close. */
export function Sheet({ open, onClose, children, above }: { open: boolean; onClose: () => void; children: ReactNode; /** Drawn over everything, such as confetti. */ above?: ReactNode }) {
    const { colors } = useTheme();
    const { bottom } = useSafeAreaInsets();
    const keyboard = useKeyboardHeight();
    // An open keyboard behind a sheet swallows the first tap on it.
    useEffect(() => { if (open) Keyboard.dismiss(); }, [open]);
    return (
        <Modal visible={open} transparent animationType="slide" onRequestClose={onClose} statusBarTranslucent>
            <Pressable accessibilityRole="button" accessibilityLabel="Close" onPress={onClose} style={styles.shade} />
            <View accessibilityViewIsModal style={[styles.sheet, { backgroundColor: colors.surface, paddingBottom: (Platform.OS === 'ios' && keyboard ? keyboard : bottom) + 14 }]}>{children}</View>
            {above}
        </Modal>
    );
}

export function SheetItem({ icon: Icon, label, danger, onPress }: { icon: LucideIcon; label: string; danger?: boolean; onPress: () => void }) {
    const { colors } = useTheme();
    const ink = danger ? colors.error : colors.text;
    return (
        <Pressable accessibilityRole="button" onPress={() => { tap(); onPress(); }} style={({ pressed }) => [styles.item, { opacity: pressed ? 0.6 : 1 }]}>
            <Icon size={22} strokeWidth={1.7} color={ink} />
            <Txt v="strong" style={{ color: ink }}>{label}</Txt>
        </Pressable>
    );
}

const styles = StyleSheet.create({
    shade: { flex: 1, backgroundColor: `${HONEST.voidDeep}99` },
    sheet: { paddingHorizontal: 20, paddingTop: 18, borderTopLeftRadius: RADIUS.sheet, borderTopRightRadius: RADIUS.sheet, borderTopWidth: 1, borderColor: `${HONEST.gold}59` },
    item: { flexDirection: 'row', alignItems: 'center', gap: 16, minHeight: 56 },
});

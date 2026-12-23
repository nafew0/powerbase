import { useEffect, useRef, type ComponentRef, type ReactNode } from 'react';
import { Keyboard, Modal, Platform, Pressable, ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import { useIsFocused } from 'expo-router';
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
    const { top, bottom } = useSafeAreaInsets();
    const { height } = useWindowDimensions();
    const scroll = useRef<ComponentRef<typeof ScrollView>>(null);
    const keyboard = useKeyboardHeight();
    // A tapped notification can open another page: the sheet stays with its own.
    const inFront = useIsFocused();
    // An open keyboard behind a sheet swallows the first tap on it.
    useEffect(() => { if (open) Keyboard.dismiss(); }, [open]);
    const under = (Platform.OS === 'ios' && keyboard ? keyboard : bottom) + 14;
    return (
        <Modal visible={open && inFront} transparent animationType="slide" onRequestClose={onClose} statusBarTranslucent>
            <Pressable accessibilityRole="button" accessibilityLabel="Close" onPress={onClose} style={styles.shade} />
            <View accessibilityViewIsModal style={[styles.sheet, { backgroundColor: colors.surface, paddingBottom: under }]}>
                {/* Tall sheets scroll: large text, small phones, an open keyboard. Text fields sit at the end. */}
                <ScrollView ref={scroll} bounces={false} nestedScrollEnabled keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false} style={{ flexGrow: 0, maxHeight: height - top - under - 40 }} contentContainerStyle={{ flexGrow: 0 }} onLayout={() => { if (keyboard) scroll.current?.scrollToEnd({ animated: false }); }}>{children}</ScrollView>
            </View>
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

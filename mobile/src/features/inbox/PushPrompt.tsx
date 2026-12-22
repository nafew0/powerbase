import { useCallback, useEffect, useState } from 'react';
import { AppState, StyleSheet, View } from 'react-native';
import { askForPush, pushPermission, registerDevice, type Permission } from '@/api/push';
import { useTheme } from '@/theme/ThemeProvider';
import { HONEST } from '@/theme/tokens';
import { Button } from '@/ui/Button';
import { BellRing } from '@/ui/icons';
import { Txt } from '@/ui/Txt';

/** Follows the phone's own setting, also when it is changed in Settings. */
export function usePermission() {
    const [state, setState] = useState<Permission | null>(null);
    useEffect(() => {
        const read = () => void pushPermission().then(setState).catch(() => setState('none'));
        read();
        const listener = AppState.addEventListener('change', next => { if (next === 'active') read(); });
        return () => listener.remove();
    }, []);
    const ask = useCallback(async () => {
        const next = await askForPush().catch(() => 'none' as const);
        setState(next);
        if (next === 'granted') await registerDevice().catch(() => undefined);
    }, []);
    return { state, ask };
}

/** Asked at the moment it helps, never at first launch. Gone once answered. */
export function PushPrompt({ text, action }: { text: string; action: string }) {
    const { colors } = useTheme();
    const { state, ask } = usePermission();
    if (state !== 'ask') return null;
    return (
        <View style={[styles.card, { backgroundColor: colors.surface }]}>
            <View style={styles.row}><BellRing size={22} strokeWidth={1.7} color={colors.accentText} /><Txt style={{ flex: 1 }}>{text}</Txt></View>
            <Button title={action} kind="secondary" onPress={() => void ask()} />
        </View>
    );
}

const styles = StyleSheet.create({
    card: { gap: 14, padding: 16, borderRadius: 20, borderWidth: 1, borderColor: `${HONEST.gold}59` },
    row: { flexDirection: 'row', alignItems: 'center', gap: 12 },
});

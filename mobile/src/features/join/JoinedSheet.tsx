import { useEffect, useState } from 'react';
import { Modal, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Confetti } from '@/game/Confetti';
import { rewardHaptic } from '@/game/haptics';
import { useSession } from '@/session/SessionProvider';
import { useTheme } from '@/theme/ThemeProvider';
import { HONEST, RADIUS } from '@/theme/tokens';
import { Badge } from '@/ui/Badge';
import { Button } from '@/ui/Button';
import { Txt } from '@/ui/Txt';

/** Shown once, over Home, the moment an applicant becomes a member. */
export function JoinedSheet() {
    const { justJoined, clearJustJoined, me } = useSession();
    const { colors } = useTheme();
    const { bottom } = useSafeAreaInsets();
    const [burst, setBurst] = useState(0);
    useEffect(() => {
        if (!justJoined) return;
        const timer = setTimeout(() => { setBurst(n => n + 1); rewardHaptic(3); }, 450);
        return () => clearTimeout(timer);
    }, [justJoined]);
    return (
        <Modal visible={justJoined} transparent animationType="slide" onRequestClose={clearJustJoined} statusBarTranslucent>
            <View style={styles.shade}>
                <View accessibilityViewIsModal style={[styles.sheet, { backgroundColor: colors.surface, paddingBottom: bottom + 20 }]}>
                    <Badge kind="star" size={92} />
                    <Txt v="title" accessibilityRole="header" style={styles.center}>You're in{me?.display_name ? `, ${me.display_name.split(' ')[0]}` : ''}</Txt>
                    <Txt v="lead" color="muted" style={styles.center}>Welcome to PowerBase. Say hello, and answer someone else while you're here.</Txt>
                    <View style={{ alignSelf: 'stretch', marginTop: 8 }}><Button title="Enter PowerBase" onPress={clearJustJoined} /></View>
                </View>
                <Confetti burst={burst} count={70} />
            </View>
        </Modal>
    );
}

const styles = StyleSheet.create({
    shade: { flex: 1, justifyContent: 'flex-end', backgroundColor: `${HONEST.voidDeep}99` },
    sheet: { alignItems: 'center', gap: 12, padding: 24, paddingTop: 32, borderTopLeftRadius: RADIUS.sheet, borderTopRightRadius: RADIUS.sheet, borderTopWidth: 1, borderColor: `${HONEST.gold}59` },
    center: { textAlign: 'center' },
});

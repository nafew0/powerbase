import { StyleSheet, View } from 'react-native';
import { router } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import { useTheme } from '@/theme/ThemeProvider';
import { HONEST } from '@/theme/tokens';
import { Arc } from '@/ui/Arc';
import { Button } from '@/ui/Button';
import { Lock } from '@/ui/icons';
import { Txt } from '@/ui/Txt';
import { progressText, progressValue, type UnlockProgress } from './links';

/** What a locked profile shows: shapes only, never data (docs/DESIGN.md §8). */
export function LockedProfile({ name, own, progress }: { name: string; own: boolean; progress: UnlockProgress | null }) {
    const { colors } = useTheme();
    return (
        <View style={[styles.card, { borderColor: `${HONEST.gold}59`, backgroundColor: colors.surface }]}>
            <LinearGradient colors={[`${HONEST.nebulaDeep}${colors.bg === HONEST.void ? 'ff' : '1f'}`, `${HONEST.nebulaDeep}00`]} start={{ x: 0, y: 0 }} end={{ x: 0.8, y: 1 }} style={StyleSheet.absoluteFill} />
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 16 }}>
                {own && progress ? <Arc size={92} stroke={5} progress={progressValue(progress)} label="Full profile progress"><Lock size={24} color={colors.accentText} /></Arc> : <Lock size={26} color={colors.accentText} />}
                <View style={{ flex: 1, gap: 4 }}>
                    <Txt v="section">{own ? (progress ? progressText(progress) : 'Your full profile is locked') : `${name}'s full profile is still locked`}</Txt>
                    <Txt v="small" color="muted">{own ? 'It opens after 7 days and 75 points.' : 'It opens after 7 days and 75 points. You can already send a message.'}</Txt>
                </View>
            </View>
            {own && <>
                <View aria-hidden style={{ flexDirection: 'row', gap: 8, opacity: 0.5 }}>{[0, 1, 2].map(i => <View key={i} style={{ flex: 1, height: 76, borderRadius: 14, backgroundColor: colors.raised }} />)}</View>
                <Txt v="small">Opens 5 work photos, 5 more areas, a longer introduction and your social links.</Txt>
                <Button title="Post to unlock it" onPress={() => router.push('/compose')} />
            </>}
        </View>
    );
}

const styles = StyleSheet.create({ card: { gap: 16, padding: 20, borderRadius: 24, borderWidth: 1, overflow: 'hidden' } });

import { Pressable, StyleSheet, View } from 'react-native';
import { router } from 'expo-router';
import { tap } from '@/game/haptics';
import { CHECKLIST_STEPS, type GameState } from '@/game/shared/contract';
import { doneCount, openStep } from '@/game/shared/steps';
import { useTheme } from '@/theme/ThemeProvider';
import { ChevronRight } from '@/ui/icons';
import { Txt } from '@/ui/Txt';
import { stepScreen } from './words';

/** The six welcome steps: what is left, and where to do it. Gone when all are done. */
export function Checklist({ game }: { game: GameState }) {
    const { colors } = useTheme();
    const done = doneCount(game);
    if (done === CHECKLIST_STEPS.length) return null;
    return (
        <View style={{ gap: 14 }}>
            <View style={styles.head}><Txt v="section" accessibilityRole="header">Welcome checklist</Txt><Txt v="small" color="muted">{done} of {CHECKLIST_STEPS.length}</Txt></View>
            <View aria-hidden style={{ flexDirection: 'row', gap: 6 }}>{CHECKLIST_STEPS.map((step, i) => <View key={step} style={{ flex: 1, height: 5, borderRadius: 3, backgroundColor: i < done ? colors.accent : colors.raised }} />)}</View>
            <View>
                {CHECKLIST_STEPS.filter(step => !game.steps.includes(step)).map(step => {
                    const { title, hint } = openStep(step, game);
                    return (
                        <Pressable key={step} accessibilityRole="button" onPress={() => { tap(); router.push(stepScreen(step, game.welcome_post) as never); }} style={({ pressed }) => [styles.row, { borderColor: colors.border, opacity: pressed ? 0.6 : 1 }]}>
                            <View style={[styles.circle, { borderColor: colors.accent }]} />
                            <View style={{ flex: 1 }}><Txt v="strong">{title}</Txt><Txt v="small" color="muted">{hint}</Txt></View>
                            <ChevronRight size={20} color={colors.faint} />
                        </Pressable>
                    );
                })}
            </View>
        </View>
    );
}

const styles = StyleSheet.create({
    head: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between' },
    row: { flexDirection: 'row', alignItems: 'center', gap: 14, minHeight: 68, paddingVertical: 8, borderBottomWidth: StyleSheet.hairlineWidth },
    circle: { width: 22, height: 22, borderRadius: 11, borderWidth: 1.5 },
});

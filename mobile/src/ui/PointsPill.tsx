import { StyleSheet, View } from 'react-native';
import { FONT } from '@/theme/fonts';
import { useTheme } from '@/theme/ThemeProvider';
import { Coin } from './Coin';
import { Flame } from './Flame';
import { Txt } from './Txt';

/** Points and streak in the top bar. Real numbers arrive with P5. */
export function PointsPill({ points, streak }: { points: number; streak: number }) {
    const { colors } = useTheme();
    return (
        <View accessible accessibilityLabel={`${points} points, ${streak} day streak`} style={[styles.pill, { borderColor: colors.border, backgroundColor: colors.surface }]}>
            <Coin size={22} />
            <Txt color="accentText" style={styles.number}>{points}</Txt>
            <View style={{ width: 1, height: 16, backgroundColor: colors.border }} />
            <Flame size={18} lit={streak > 0} />
            <Txt style={styles.number}>{streak}</Txt>
        </View>
    );
}

const styles = StyleSheet.create({
    pill: { flexDirection: 'row', alignItems: 'center', gap: 7, minHeight: 44, paddingLeft: 9, paddingRight: 14, borderRadius: 22, borderWidth: 1 },
    number: { fontFamily: FONT.bold, fontSize: 14, fontVariant: ['tabular-nums'] },
});

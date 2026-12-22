import { useEffect, useRef, type ComponentRef, type Ref } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withSequence, withSpring, withTiming } from 'react-native-reanimated';
import { usePoints } from '@/game/PointsProvider';
import { FONT } from '@/theme/fonts';
import { useTheme } from '@/theme/ThemeProvider';
import { SPRING_REWARD } from '@/theme/tokens';
import { Coin } from './Coin';
import { Flame } from './Flame';
import { Txt } from './Txt';

/** Points and streak in the top bar. */
export function PointsPill({ points, streak, ref }: { points: number; streak?: number; ref?: Ref<ComponentRef<typeof View>> }) {
    const { colors } = useTheme();
    const still = useReducedMotion();
    const scale = useSharedValue(1);
    const last = useRef(points);
    useEffect(() => {
        if (points > last.current && !still) scale.value = withSequence(withTiming(1.18, { duration: 110 }), withSpring(1, SPRING_REWARD));
        last.current = points;
    }, [points, scale, still]);
    const pulse = useAnimatedStyle(() => ({ transform: [{ scale: scale.value }] }));
    return (
        <Animated.View style={pulse}>
            <View ref={ref} collapsable={false} accessible accessibilityLabel={`${points} points${streak === undefined ? '' : `, ${streak} day streak`}`} style={[styles.pill, { borderColor: colors.border, backgroundColor: colors.surface }]}>
                <Coin size={22} />
                <Txt color="accentText" style={styles.number}>{points}</Txt>
                {streak !== undefined && <>
                    <View style={{ width: 1, height: 16, backgroundColor: colors.border }} />
                    <Flame size={18} lit={streak > 0} />
                    <Txt style={styles.number}>{streak}</Txt>
                </>}
            </View>
        </Animated.View>
    );
}

/** The signed-in member's own pill. */
export function MyPoints() {
    const { points, streak, target } = usePoints();
    return points === null ? null : <PointsPill ref={target} points={points} streak={streak} />;
}

const styles = StyleSheet.create({
    pill: { flexDirection: 'row', alignItems: 'center', gap: 7, minHeight: 44, paddingLeft: 9, paddingRight: 14, borderRadius: 22, borderWidth: 1 },
    number: { fontFamily: FONT.bold, fontSize: 14, fontVariant: ['tabular-nums'] },
});

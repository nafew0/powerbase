import { useEffect } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated, { Easing, useAnimatedProps, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { useStill } from '@/game/settings';
import Svg, { Path } from 'react-native-svg';
import { useTheme } from '@/theme/ThemeProvider';
import { DURATION, EASE_OUT, HONEST } from '@/theme/tokens';
import { Spark } from './Spark';

const AnimatedPath = Animated.createAnimatedComponent(Path);
const H = 34;
const EDGE = 28;
const PEAK = -8;

/** Steps done, as a spark travelling over a horizon. */
export function HorizonProgress({ step, steps }: { step: number; steps: number }) {
    const { colors } = useTheme();
    const width = useWindowDimensions().width - 48;
    const still = useStill();
    const target = 0.08 + (0.92 * step) / Math.max(1, steps);
    const at = useSharedValue(target);
    useEffect(() => {
        at.value = still ? target : withTiming(target, { duration: DURATION.reveal, easing: Easing.bezier(...EASE_OUT) });
    }, [at, still, target]);
    const x0 = 4;
    const x1 = width - 4;
    const curve = `M${x0} ${EDGE} Q${width / 2} ${PEAK} ${x1} ${EDGE}`;
    // A shallow curve is longer than its width by about 8/3 of (height / width) squared.
    const span = x1 - x0;
    const length = span * (1 + (8 / 3) * ((EDGE - PEAK) / 2 / span) ** 2);
    const line = useAnimatedProps(() => ({ strokeDashoffset: length * (1 - at.value) }));
    const spark = useAnimatedStyle(() => {
        const t = at.value;
        const q = 1 - t;
        return { transform: [{ translateX: x0 + (x1 - x0) * t - 13 }, { translateY: q * q * EDGE + 2 * q * t * PEAK + t * t * EDGE - 13 }] };
    });
    return (
        <View accessible accessibilityRole="progressbar" accessibilityLabel="Your progress" accessibilityValue={{ min: 0, max: steps, now: step }} style={{ height: H, marginHorizontal: 24 }}>
            <Svg width={width} height={H} style={{ overflow: 'visible' }}>
                <Path d={curve} fill="none" stroke={colors.border} strokeWidth={4} strokeLinecap="round" />
                <AnimatedPath d={curve} fill="none" stroke={HONEST.gold} strokeWidth={4} strokeLinecap="round" strokeDasharray={[length, length]} animatedProps={line} />
            </Svg>
            <Animated.View style={[styles.spark, spark]}><Spark size={26} /></Animated.View>
        </View>
    );
}

const styles = StyleSheet.create({ spark: { position: 'absolute', left: 0, top: 0 } });

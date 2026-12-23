import { useEffect, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { Easing, useAnimatedProps, useAnimatedStyle, useSharedValue, withDelay, withSpring, withTiming } from 'react-native-reanimated';
import { useStill } from '@/game/settings';
import Svg, { Defs, LinearGradient, Path, Stop } from 'react-native-svg';
import { useTheme } from '@/theme/ThemeProvider';
import { DURATION, EASE_OUT, HONEST, SPRING_REWARD } from '@/theme/tokens';
import { arcPath, polar } from './geometry';
import { Spark } from './Spark';
import { useSvgId } from './useSvgId';

const AnimatedPath = Animated.createAnimatedComponent(Path);

interface ArcProps {
    /** 0 to 1. */
    progress: number;
    size?: number;
    stroke?: number;
    start?: number;
    sweep?: number;
    /** What the arc measures, for screen readers. */
    label: string;
    children?: ReactNode;
}

/** Progress as an arc with the spark at its head. It draws itself in once. */
export function Arc({ progress, size = 96, stroke = 5, start = -135, sweep = 270, label, children }: ArcProps) {
    const { colors } = useTheme();
    const id = useSvgId();
    const still = useStill();
    const value = Math.min(1, Math.max(0, progress));
    const spark = Math.max(20, stroke * 5.2);
    const radius = size / 2 - spark / 2;
    const length = (2 * Math.PI * radius * sweep * value) / 360;
    const head = polar(size / 2, radius, start + sweep * value);
    const drawn = useSharedValue(still ? 1 : 0);
    const pop = useSharedValue(still ? 1 : 0);

    useEffect(() => {
        if (still) return;
        drawn.value = withTiming(1, { duration: DURATION.big, easing: Easing.bezier(...EASE_OUT) });
        pop.value = withDelay(DURATION.reveal, withSpring(1, SPRING_REWARD));
    }, [drawn, pop, still]);

    const lineProps = useAnimatedProps(() => ({ strokeDashoffset: length * (1 - drawn.value) }));
    const sparkStyle = useAnimatedStyle(() => ({ transform: [{ scale: pop.value }] }));

    return (
        <View accessible accessibilityRole="progressbar" accessibilityLabel={label} accessibilityValue={{ min: 0, max: 100, now: Math.round(value * 100) }} style={{ width: size, height: size }}>
            <Svg width={size} height={size}>
                <Defs>
                    <LinearGradient id={id} x1="0" y1="1" x2="1" y2="0">
                        <Stop offset="0" stopColor={HONEST.goldMetal2} />
                        <Stop offset="0.6" stopColor={HONEST.gold} />
                        <Stop offset="1" stopColor={HONEST.goldPale} />
                    </LinearGradient>
                </Defs>
                <Path d={arcPath(size / 2, radius, start, start + sweep)} fill="none" stroke={colors.border} strokeWidth={stroke} strokeLinecap="round" />
                {value > 0 && (
                    <AnimatedPath
                        d={arcPath(size / 2, radius, start, start + sweep * value)}
                        fill="none"
                        stroke={`url(#${id})`}
                        strokeWidth={stroke}
                        strokeLinecap="round"
                        strokeDasharray={[length, 9999]}
                        animatedProps={lineProps}
                    />
                )}
            </Svg>
            <Animated.View style={[styles.spark, { left: head.x - spark / 2, top: head.y - spark / 2 }, sparkStyle]}>
                <Spark size={spark} />
            </Animated.View>
            <View style={styles.center}>{children}</View>
        </View>
    );
}

const styles = StyleSheet.create({
    spark: { position: 'absolute' },
    center: { ...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'center', pointerEvents: 'none' },
});

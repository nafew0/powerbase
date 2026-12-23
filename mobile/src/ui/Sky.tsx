import { useEffect, useMemo } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useSharedValue, withRepeat, withTiming } from 'react-native-reanimated';
import { useStill } from '@/game/settings';
import Svg, { Circle, Defs, Ellipse, RadialGradient, Stop } from 'react-native-svg';
import { useTheme } from '@/theme/ThemeProvider';
import { HONEST } from '@/theme/tokens';
import { seeded } from './geometry';
import { useSvgId } from './useSvgId';

const STARS = [HONEST.starlight, HONEST.starlight, HONEST.goldLight, HONEST.nebulaTint];

function Cloud({ color, strength, size, style, drift }: { color: string; strength: number; size: number; style: object; drift: number }) {
    const id = useSvgId();
    const still = useStill();
    const t = useSharedValue(0);
    useEffect(() => {
        t.value = still ? 0 : withRepeat(withTiming(1, { duration: 26000, easing: Easing.inOut(Easing.quad) }), -1, true);
    }, [still, t]);
    const move = useAnimatedStyle(() => ({ transform: [{ translateX: drift * t.value }, { translateY: -drift * 0.8 * t.value }, { scale: 1 + 0.1 * t.value }] }));
    return (
        <Animated.View style={[styles.cloud, { width: size, height: size }, style, move]}>
            <Svg width={size} height={size}>
                <Defs>
                    <RadialGradient id={id} cx="50%" cy="50%" r="50%">
                        <Stop offset="0" stopColor={color} stopOpacity={strength} />
                        <Stop offset="0.55" stopColor={color} stopOpacity={strength * 0.4} />
                        <Stop offset="1" stopColor={color} stopOpacity={0} />
                    </RadialGradient>
                </Defs>
                <Ellipse cx={size / 2} cy={size / 2} rx={size / 2} ry={size / 2} fill={`url(#${id})`} />
            </Svg>
        </Animated.View>
    );
}

/** The nebula and stars behind every screen. Day keeps a faint warm haze. */
export function Sky({ strength = 1, seed = 3 }: { strength?: number; seed?: number }) {
    const { mode } = useTheme();
    const { width, height } = useWindowDimensions();
    const night = mode === 'night';
    const stars = useMemo(() => {
        const next = seeded(seed);
        return Array.from({ length: 46 }, () => ({ x: next(), y: next(), r: 0.5 + next() * next() * 1.2, o: 0.25 + next() * 0.55, c: STARS[Math.floor(next() * STARS.length)] }));
    }, [seed]);
    return (
        <View style={[StyleSheet.absoluteFill, { opacity: strength, overflow: 'hidden', pointerEvents: 'none' }]} aria-hidden accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
            <Cloud color={night ? HONEST.nebulaGlow : HONEST.gold} strength={night ? 0.42 : 0.32} size={560} drift={-46} style={{ right: -230, top: -210 }} />
            <Cloud color={night ? HONEST.nebulaHaze : HONEST.nebulaTint} strength={night ? 0.5 : 0.22} size={560} drift={50} style={{ left: -280, bottom: -220 }} />
            {night && (
                <Svg width={width} height={height} style={StyleSheet.absoluteFill}>
                    {stars.map((s, i) => <Circle key={i} cx={s.x * width} cy={s.y * height} r={s.r} fill={s.c} opacity={s.o} />)}
                </Svg>
            )}
        </View>
    );
}

const styles = StyleSheet.create({ cloud: { position: 'absolute' } });

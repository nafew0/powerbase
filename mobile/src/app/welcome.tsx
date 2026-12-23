import { useEffect } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import { router } from 'expo-router';
import Animated, { Easing, FadeInDown, useAnimatedProps, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { useStill } from '@/game/settings';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Circle, Path } from 'react-native-svg';
import { ROLES, EASE_OUT, HONEST } from '@/theme/tokens';
import { Button } from '@/ui/Button';
import { LogoMark } from '@/ui/Logo';
import { NightTheme } from '@/theme/ThemeProvider';
import { Sky } from '@/ui/Sky';
import { Txt } from '@/ui/Txt';

const AnimatedPath = Animated.createAnimatedComponent(Path);
const LINES = 'M46 150 L124 96 L206 140 L322 88 M206 140 L250 226 L350 262 M46 150 L30 252 M250 226 L223 312';
const STARS = [[46, 150, 3], [124, 96, 2.4], [206, 140, 3.4], [322, 88, 2.6], [250, 226, 2.6], [350, 262, 3], [30, 252, 2.2]];
const LENGTH = 900;

/** First screen: a constellation draws itself into the logo's starburst. */
function Night() {
    const { width } = useWindowDimensions();
    const { bottom } = useSafeAreaInsets();
    const still = useStill();
    const drawn = useSharedValue(still ? 1 : 0);
    const rise = useSharedValue(still ? 1 : 0);
    useEffect(() => {
        if (still) return;
        drawn.value = withTiming(1, { duration: 1800, easing: Easing.out(Easing.cubic) });
        rise.value = withTiming(1, { duration: 1300, easing: Easing.bezier(...EASE_OUT) });
    }, [drawn, rise, still]);
    const lines = useAnimatedProps(() => ({ strokeDashoffset: LENGTH * (1 - drawn.value) }));
    const mark = useAnimatedStyle(() => ({ opacity: rise.value, transform: [{ translateY: 40 * (1 - rise.value) }, { scale: 0.9 + 0.1 * rise.value }] }));
    const enter = (delay: number) => (still ? undefined : FadeInDown.delay(delay).duration(700));
    const scale = width / 390;

    return (
        <View style={styles.page}>
            <Sky seed={5} />
            <Svg width={width} height={400 * scale} viewBox="0 0 390 400" style={styles.lines}>
                <AnimatedPath d={LINES} fill="none" stroke={HONEST.gold} strokeOpacity={0.35} strokeWidth={1} strokeDasharray={[LENGTH, LENGTH]} animatedProps={lines} />
                {STARS.map(([x, y, r]) => <Circle key={x} cx={x} cy={y} r={r} fill={HONEST.goldLight} />)}
            </Svg>
            <View style={[styles.middle, { paddingTop: 268 * scale }]}>
                <Animated.View style={mark}><LogoMark size={148} /></Animated.View>
                <Animated.View entering={enter(500)}><Txt v="display" style={styles.name}>PowerBase</Txt></Animated.View>
                <Animated.View entering={enter(650)}><Txt v="lead" style={styles.line}>Find people you can trust with the work, and be found for yours.</Txt></Animated.View>
            </View>
            <Animated.View entering={enter(850)} style={[styles.actions, { paddingBottom: bottom + 20 }]}>
                <Button title="Join PowerBase" onPress={() => router.push('/join')} />
                <Button title="I'm already a member" kind="secondary" onPress={() => router.push('/sign-in')} />
                <Txt v="small" style={styles.note}>A private community. Dylan or Lexi approves every member.</Txt>
            </Animated.View>
        </View>
    );
}

const night = ROLES.night;
const styles = StyleSheet.create({
    page: { flex: 1, backgroundColor: night.bg },
    lines: { position: 'absolute', left: 0, top: 0 },
    middle: { flex: 1, alignItems: 'center', paddingHorizontal: 28 },
    name: { color: night.accentText, marginTop: 16 },
    line: { color: night.muted, textAlign: 'center', maxWidth: 290, marginTop: 12 },
    actions: { gap: 12, paddingHorizontal: 24 },
    note: { color: night.faint, textAlign: 'center', marginTop: 4 },
});

/** The first page is always a night sky. */
export default function Welcome() {
    return <NightTheme><Night /></NightTheme>;
}

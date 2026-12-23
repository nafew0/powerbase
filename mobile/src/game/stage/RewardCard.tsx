import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { Easing, useAnimatedProps, useAnimatedStyle, useSharedValue, withDelay, withSpring, withTiming } from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';
import { FONT } from '@/theme/fonts';
import { HONEST, SPRING_REWARD } from '@/theme/tokens';
import { Badge } from '@/ui/Badge';
import { Flame } from '@/ui/Flame';
import { Txt } from '@/ui/Txt';
import type { Card } from '../GameProvider';
import { useStill } from '../settings';

const AnimatedPath = Animated.createAnimatedComponent(Path);

/** A tick that draws itself. */
export function DrawnTick({ size = 26, delay = 0 }: { size?: number; delay?: number }) {
    const still = useStill();
    const drawn = useSharedValue(still ? 1 : 0);
    useEffect(() => { if (!still) drawn.value = withDelay(delay, withTiming(1, { duration: 420, easing: Easing.out(Easing.cubic) })); }, [delay, drawn, still]);
    const props = useAnimatedProps(() => ({ strokeDashoffset: 26 * (1 - drawn.value) }));
    return <Svg width={size} height={size} viewBox="0 0 24 24"><AnimatedPath d="M4.5 12.5 L10 18 L19.5 6.5" fill="none" stroke={HONEST.gold} strokeWidth={2.8} strokeLinecap="round" strokeLinejoin="round" strokeDasharray={[26, 99]} animatedProps={props} /></Svg>;
}

/** The day turns over from yesterday's number to today's. */
function Day({ day }: { day: number }) {
    const still = useStill();
    const turn = useSharedValue(still ? 1 : 0);
    useEffect(() => { if (!still) turn.value = withDelay(350, withTiming(1, { duration: 600, easing: Easing.inOut(Easing.cubic) })); }, [still, turn]);
    const before = useAnimatedStyle(() => ({ opacity: turn.value < 0.5 ? 1 : 0, transform: [{ perspective: 200 }, { rotateX: `${turn.value * -180}deg` }] }));
    const after = useAnimatedStyle(() => ({ opacity: turn.value < 0.5 ? 0 : 1, transform: [{ perspective: 200 }, { rotateX: `${180 - turn.value * 180}deg` }] }));
    const face = { fontFamily: FONT.display, fontSize: 26, lineHeight: 32, color: HONEST.goldLight };
    return (
        <View>
            <Animated.View style={after}><Txt style={face}>{day}</Txt></Animated.View>
            <Animated.View style={[StyleSheet.absoluteFill, { alignItems: 'center' }, before]}><Txt style={face}>{day - 1}</Txt></Animated.View>
        </View>
    );
}

/** Tiers 2 and 3: a streak day, or everything new that came at the same moment. */
export function RewardCard({ card }: { card: Card }) {
    const still = useStill();
    const pop = useSharedValue(still ? 1 : 0.2);
    useEffect(() => { if (!still) pop.value = withDelay(100, withSpring(1, SPRING_REWARD)); }, [pop, still]);
    const icon = useAnimatedStyle(() => ({ transform: [{ scale: pop.value }] }));
    return (
        <View style={styles.card}>
            {card.away && <Txt v="small" style={{ color: HONEST.gold, marginBottom: 6 }}>While you were away</Txt>}
            <View style={styles.row}>
                <Animated.View style={[styles.icon, icon]}>{card.icon === 'flame' ? <Flame size={34} /> : card.icon === 'tick' ? <DrawnTick delay={250} /> : <Badge kind="star" size={50} />}</Animated.View>
                <View style={{ flex: 1 }}>
                    {card.icon === 'flame'
                        ? <View style={{ flexDirection: 'row', alignItems: 'center', gap: 7 }}><Txt v="strong" style={styles.title}>Day</Txt><Day day={card.day ?? 1} /><Txt v="strong" style={styles.title}>{card.title}</Txt></View>
                        : <Txt style={styles.head}>{card.title}</Txt>}
                    {card.detail && <Txt v="small" style={{ color: HONEST.silver }}>{card.detail}</Txt>}
                </View>
            </View>
            {card.lines?.map((line, i) => (
                <View key={line.title} style={styles.line}>
                    <View style={{ width: 50, alignItems: 'center' }}>{line.icon === 'tick' ? <DrawnTick size={18} delay={600 + i * 120} /> : <Badge kind="star" size={22} />}</View>
                    <Txt style={{ flex: 1, color: HONEST.starlight }}>{line.title}</Txt>
                </View>
            ))}
        </View>
    );
}

const styles = StyleSheet.create({
    // Night in both themes, so the gold keeps its contrast.
    card: { padding: 16, borderRadius: 24, borderWidth: 1, borderColor: `${HONEST.gold}80`, backgroundColor: HONEST.void2 },
    row: { flexDirection: 'row', alignItems: 'center', gap: 14 },
    icon: { width: 50, height: 50, borderRadius: 25, alignItems: 'center', justifyContent: 'center', backgroundColor: HONEST.void3 },
    title: { color: HONEST.starlight, fontSize: 18 },
    head: { fontFamily: FONT.display, fontSize: 21, lineHeight: 27, color: HONEST.starlight },
    line: { flexDirection: 'row', alignItems: 'center', gap: 14, paddingTop: 10 },
});

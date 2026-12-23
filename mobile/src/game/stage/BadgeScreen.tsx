import { useEffect, useMemo, useState } from 'react';
import { Share, StyleSheet, View } from 'react-native';
import Animated, { Easing, FadeInDown, useAnimatedStyle, useSharedValue, withDelay, withRepeat, withSpring, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Defs, Path, RadialGradient, Stop } from 'react-native-svg';
import { HONEST } from '@/theme/tokens';
import { Badge } from '@/ui/Badge';
import { Button } from '@/ui/Button';
import { rayPath } from '@/ui/geometry';
import { Txt } from '@/ui/Txt';
import { useSvgId } from '@/ui/useSvgId';
import { Confetti } from '../Confetti';
import { rewardHaptic } from '../haptics';
import { useStill } from '../settings';
import type { OverlayEvent } from '../shared/types';
import { playSound } from '../sound';
import { Backdrop } from './Backdrop';

const RAYS = 760;

function Rays() {
    const id = useSvgId();
    const still = useStill();
    const turn = useSharedValue(0);
    useEffect(() => { turn.value = still ? 0 : withRepeat(withTiming(1, { duration: 40_000, easing: Easing.linear }), -1); }, [still, turn]);
    const style = useAnimatedStyle(() => ({ transform: [{ rotate: `${turn.value * 360}deg` }] }));
    const d = useMemo(() => rayPath(RAYS / 2, 18), []);
    return (
        <Animated.View style={[styles.rays, style]}>
            <Svg width={RAYS} height={RAYS}>
                <Defs><RadialGradient id={id} gradientUnits="userSpaceOnUse" cx={RAYS / 2} cy={RAYS / 2} r={RAYS / 2}><Stop offset="0.12" stopColor={HONEST.goldLight} stopOpacity={0.24} /><Stop offset="0.85" stopColor={HONEST.goldLight} stopOpacity={0} /></RadialGradient></Defs>
                <Path d={d} fill={`url(#${id})`} />
            </Svg>
        </Animated.View>
    );
}

/** Tier 4: the badge flips in, with rays, confetti and a fanfare. */
export function BadgeScreen({ event, onClose }: { event: Extract<OverlayEvent, { tier: 4 }>; onClose: () => void }) {
    const { top, bottom } = useSafeAreaInsets();
    const still = useStill();
    const [burst, setBurst] = useState(0);
    const flip = useSharedValue(still ? 1 : 0);
    useEffect(() => {
        const quiet = playSound('fanfare');
        rewardHaptic(4);
        if (!still) flip.value = withDelay(150, withSpring(1, { stiffness: 160, damping: 14 }));
        const timer = setTimeout(() => setBurst(1), 420);
        return () => { clearTimeout(timer); quiet(); };
    }, [flip, still]);
    const badge = useAnimatedStyle(() => ({ opacity: Math.min(1, flip.value * 5), transform: [{ perspective: 900 }, { rotateY: `${(1 - flip.value) * 200}deg` }, { scale: 0.2 + flip.value * 0.8 }] }));
    const rise = (delay: number) => (still ? undefined : FadeInDown.delay(delay).duration(700));
    return (
        <Backdrop glow="ember" onTap={onClose}>
            <View style={[styles.page, { paddingTop: top + 40, paddingBottom: bottom + 20 }]}>
                <View style={styles.middle}>
                    {event.away && <Txt v="strong" style={{ color: HONEST.gold }}>While you were away</Txt>}
                    <View style={styles.badge}><Rays /><Animated.View style={badge}><Badge kind={event.badge} size={210} /></Animated.View></View>
                    <Animated.View entering={rise(700)}><Txt v="display" accessibilityRole="header" style={styles.title}>{event.title}</Txt></Animated.View>
                    {event.detail && <Animated.View entering={rise(850)}><Txt v="lead" style={styles.detail}>{event.detail}</Txt></Animated.View>}
                    {event.also && (
                        <Animated.View entering={rise(1000)} style={styles.also}>
                            {event.also.map(item => <View key={item.title} style={{ alignItems: 'center', gap: 6 }}><Badge kind={item.badge} size={56} /><Txt v="small" style={{ color: HONEST.silver }}>{item.title}</Txt></View>)}
                        </Animated.View>
                    )}
                </View>
                <Animated.View entering={rise(1100)} style={{ gap: 10 }}>
                    <Button title="Continue" onPress={onClose} />
                    <Button title="Share" kind="ghost" onPress={() => void Share.share({ message: `${event.title} on PowerBase` }).catch(() => undefined)} />
                </Animated.View>
            </View>
            <Confetti burst={burst} count={130} />
        </Backdrop>
    );
}

const styles = StyleSheet.create({
    page: { flex: 1, paddingHorizontal: 24 },
    middle: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 14 },
    badge: { width: 210, height: 210, alignItems: 'center', justifyContent: 'center', marginBottom: 18 },
    rays: { position: 'absolute', left: (210 - RAYS) / 2, top: (210 - RAYS) / 2, width: RAYS, height: RAYS },
    title: { textAlign: 'center', color: HONEST.starlight },
    detail: { textAlign: 'center', color: HONEST.silver, maxWidth: 320 },
    also: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 20, marginTop: 10 },
});

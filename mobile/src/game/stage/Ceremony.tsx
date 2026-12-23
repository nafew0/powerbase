import { useCallback, useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import Animated, { Easing, FadeInDown, useAnimatedStyle, useSharedValue, withDelay, withSpring, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { FONT } from '@/theme/fonts';
import { EASE_OUT, HONEST } from '@/theme/tokens';
import { Avatar } from '@/ui/Avatar';
import { Badge } from '@/ui/Badge';
import { Button } from '@/ui/Button';
import { Txt } from '@/ui/Txt';
import { Confetti } from '../Confetti';
import { rewardHaptic } from '../haptics';
import { useStill } from '../settings';
import type { OverlayEvent, PodiumEntry } from '../shared/types';
import { playSound } from '../sound';
import { Backdrop } from './Backdrop';

// Places 5 to 1 in milliseconds, in time with the drum roll (4.4 s). First place
// rises on the cymbal. The same timing as the web's PodiumReveal.
const ROLL = 300;
const FIRST = ROLL + 4400;
const RISE: Record<number, number> = { 5: 900, 4: 1600, 3: 2400, 2: 3300, 1: FIRST };
const DONE = FIRST + 1800;
const STAGE = [4, 2, 1, 3, 5]; // left to right
const TALL: Record<number, number> = { 1: 220, 2: 166, 3: 124, 4: 84, 5: 60 };

function Place({ entry, still }: { entry: PodiumEntry; still: boolean }) {
    const { rank } = entry;
    const first = rank === 1;
    const grown = useSharedValue(still ? 1 : 0);
    const shown = useSharedValue(still ? 1 : 0);
    useEffect(() => {
        if (still) { grown.value = 1; shown.value = 1; return; }
        grown.value = withDelay(RISE[rank], withTiming(1, { duration: 800, easing: Easing.bezier(...EASE_OUT) }));
        shown.value = withDelay(RISE[rank] + 220, withSpring(1, { stiffness: 260, damping: 18 }));
    }, [grown, rank, shown, still]);
    const stand = useAnimatedStyle(() => ({ height: TALL[rank] * grown.value, opacity: Math.min(1, grown.value * 6) }));
    const person = useAnimatedStyle(() => ({ opacity: Math.min(1, shown.value * 2), transform: [{ translateY: (1 - shown.value) * 30 }, { scale: 0.4 + shown.value * 0.6 }] }));
    return (
        <View accessible accessibilityLabel={`Number ${rank}: ${entry.name}, ${entry.points} points`} style={styles.place}>
            <Animated.View style={[{ alignItems: 'center', gap: 2, width: '100%' }, person]}>
                <View><Avatar name={entry.name} url={entry.avatarUrl} size={first ? 64 : rank <= 3 ? 52 : 44} /><View style={styles.medal}><Badge kind={first ? 'gold' : 'silver'} size={first ? 30 : 23} /></View></View>
                <Txt numberOfLines={1} maxFontSizeMultiplier={1.1} style={{ fontFamily: FONT.bold, fontSize: 13, lineHeight: 18, marginTop: 8, color: HONEST.starlight }}>{entry.name.split(' ')[0]}</Txt>
                <Txt maxFontSizeMultiplier={1.1} style={{ fontSize: 13, lineHeight: 17, marginBottom: 6, color: HONEST.goldLight, fontVariant: ['tabular-nums'] }}>{entry.points}</Txt>
            </Animated.View>
            <Animated.View style={[styles.stand, stand]}>
                <LinearGradient colors={first ? [`${HONEST.gold}cc`, `${HONEST.goldMetal1}59`] : [`${HONEST.silver}61`, `${HONEST.nebulaDeep}4d`]} style={StyleSheet.absoluteFill} />
                <Txt maxFontSizeMultiplier={1} style={{ fontFamily: FONT.display, fontSize: first ? 44 : rank <= 3 ? 30 : 22, lineHeight: first ? 56 : 40, color: HONEST.starlight }}>{rank}</Txt>
            </Animated.View>
        </View>
    );
}

/** Tier 5: last week's results. A tap goes straight to the end, the next one closes. */
export function Ceremony({ event, onClose }: { event: Extract<OverlayEvent, { tier: 5 }>; onClose: () => void }) {
    const { top, bottom } = useSafeAreaInsets();
    const calm = useStill();
    const [skipped, setSkipped] = useState(calm);
    const [done, setDone] = useState(calm);
    const [burst, setBurst] = useState(0);
    const advance = useCallback(() => { if (done) onClose(); else { setSkipped(true); setDone(true); } }, [done, onClose]);

    useEffect(() => {
        let quiet = () => {};
        const timers = [setTimeout(() => { playSound('fanfare'); rewardHaptic(5); setBurst(1); }, skipped ? 100 : FIRST)];
        if (!skipped) {
            timers.push(setTimeout(() => { quiet = playSound('drumroll'); }, ROLL), setTimeout(() => setDone(true), DONE));
            for (const rank of [5, 4, 3, 2]) timers.push(setTimeout(() => rewardHaptic(1), RISE[rank]));
        }
        return () => { timers.forEach(clearTimeout); quiet(); };
    }, [skipped]);

    const winner = event.podium.find(entry => entry.rank === 1);
    return (
        <Backdrop glow="nebula" onTap={advance}>
            <View style={{ flex: 1, paddingTop: top + 28 }}>
                <View style={{ alignItems: 'center', gap: 4, paddingHorizontal: 24 }}>
                    <Txt v="lead" style={{ color: HONEST.silver }}>{event.weekLabel}</Txt>
                    <Txt v="display" accessibilityRole="header" accessibilityLiveRegion="polite" adjustsFontSizeToFit numberOfLines={2} style={{ textAlign: 'center', color: HONEST.starlight }}>{done && winner ? `${winner.name.split(' ')[0]} takes Gold` : 'Last week’s results'}</Txt>
                </View>
                <View style={styles.stage}>
                    {STAGE.map(rank => { const entry = event.podium.find(item => item.rank === rank); return entry ? <Place key={`${rank}-${skipped}`} entry={entry} still={skipped} /> : null; })}
                </View>
                <View style={[styles.foot, { paddingBottom: bottom + 18 }]}>
                    {done && (
                        <Animated.View entering={calm ? undefined : FadeInDown.duration(600)} style={styles.mine}>
                            {event.me?.badge && <Badge kind={event.me.badge} size={48} />}
                            <View style={{ flex: 1 }}>
                                <Txt v="strong" style={{ color: HONEST.starlight }}>{event.me ? `You placed #${event.me.rank}, with ${event.me.points} points` : 'A new week has started'}</Txt>
                                {event.me ? !event.me.badge && <Txt v="small" style={{ color: HONEST.silver }}>50 points in a week earn Bronze.</Txt> : event.satOut && <Txt v="small" style={{ color: HONEST.silver }}>One post puts you on the board.</Txt>}
                            </View>
                        </Animated.View>
                    )}
                    <Button title={done ? 'Continue' : 'Skip'} kind={done ? 'primary' : 'ghost'} onPress={advance} />
                </View>
            </View>
            <Confetti burst={burst} count={130} />
        </Backdrop>
    );
}

const styles = StyleSheet.create({
    stage: { flex: 1, flexDirection: 'row', alignItems: 'flex-end', gap: 6, paddingHorizontal: 14 },
    place: { flex: 1, alignItems: 'center', justifyContent: 'flex-end' },
    stand: { width: '100%', alignItems: 'center', overflow: 'hidden', borderTopLeftRadius: 14, borderTopRightRadius: 14 },
    medal: { position: 'absolute', right: -8, bottom: -7 },
    foot: { gap: 14, paddingHorizontal: 20, paddingTop: 16, backgroundColor: HONEST.voidDeep, borderTopWidth: 1, borderColor: `${HONEST.gold}66` },
    mine: { flexDirection: 'row', alignItems: 'center', gap: 14 },
});

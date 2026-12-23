import { useEffect } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated, { Easing, FadeInDown, FadeOut, FadeOutDown, useAnimatedStyle, useSharedValue, withDelay, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { FONT } from '@/theme/fonts';
import { HONEST } from '@/theme/tokens';
import { Coin } from '@/ui/Coin';
import { HORIZON } from '@/ui/geometry';
import { Txt } from '@/ui/Txt';
import { useKeyboardHeight } from '@/ui/useKeyboardHeight';
import { Confetti } from '../Confetti';
import type { Card, Flight } from '../GameProvider';
import { useStill } from '../settings';
import type { OverlayEvent } from '../shared/types';
import type { ScreenPoint } from '../shared/tables';
import { BadgeScreen } from './BadgeScreen';
import { Ceremony } from './Ceremony';
import { RewardCard } from './RewardCard';

export const FLY = 850;

function FlyingCoin({ from, to, index }: { from: ScreenPoint; to: ScreenPoint; index: number }) {
    const t = useSharedValue(0);
    useEffect(() => { t.value = withDelay(index * 90, withTiming(1, { duration: FLY, easing: Easing.inOut(Easing.cubic) })); }, [index, t]);
    const bend = from.x + (index % 2 ? 90 : -70) + index * 12;
    const style = useAnimatedStyle(() => {
        const q = 1 - t.value;
        const x = q * q * from.x + 2 * q * t.value * bend + t.value * t.value * to.x;
        const y = q * q * from.y + 2 * q * t.value * (Math.min(from.y, to.y) + 60) + t.value * t.value * to.y;
        return { opacity: t.value === 0 || t.value === 1 ? 0 : 1, transform: [{ translateX: x - 11 }, { translateY: y - 11 }, { scaleX: Math.cos(t.value * 9) }] };
    });
    return <Animated.View style={[styles.coin, style]}><Coin size={22} /></Animated.View>;
}

/** Everything a reward shows, over the whole app (docs/DESIGN.md §7.1). */
export function Stage({ flights, floater, cards, overlay, onClose }: { flights: Flight[]; floater: { id: number; at: ScreenPoint; text: string } | null; cards: Card[]; overlay: { id: number; event: OverlayEvent } | null; onClose: () => void }) {
    const { width, height } = useWindowDimensions();
    const { bottom } = useSafeAreaInsets();
    const still = useStill();
    const keyboard = useKeyboardHeight();
    // Above the horizon bar, or above an open keyboard and its text field.
    const low = keyboard ? keyboard + 84 : HORIZON.height + bottom + 12;
    const bright = [...cards].reverse().find(card => card.icon !== 'flame');
    return (
        <>
            {/* GameProvider tells screen readers in words, so this part is only for the eyes. */}
            <View style={[StyleSheet.absoluteFill, styles.layer]} aria-hidden accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
                {flights.map(flight => Array.from({ length: flight.coins }, (_, i) => <FlyingCoin key={`${flight.id}-${i}`} from={flight.from} to={flight.to} index={i} />))}
                {floater && (
                    <Animated.View key={floater.id} entering={still ? undefined : FadeInDown.duration(300)} exiting={still ? undefined : FadeOut.duration(400)} style={[styles.floater, { left: Math.min(width - 90, Math.max(10, floater.at.x - 40)), top: Math.max(80, floater.at.y - 66) }]}>
                        <View style={styles.pill}><Txt maxFontSizeMultiplier={1.2} style={styles.plus}>{floater.text}</Txt></View>
                    </Animated.View>
                )}
                {bright && <Confetti key={bright.id} burst={bright.id} count={40} y={height - low - 60} />}
                <View style={[styles.cards, { bottom: low }]}>
                    {cards.map(card => <Animated.View key={card.id} entering={still ? undefined : FadeInDown.springify().damping(17).stiffness(210)} exiting={still ? undefined : FadeOutDown.duration(260)}><RewardCard card={card} /></Animated.View>)}
                </View>
            </View>
            {overlay && (overlay.event.tier === 5 ? <Ceremony key={overlay.id} event={overlay.event} onClose={onClose} /> : <BadgeScreen key={overlay.id} event={overlay.event} onClose={onClose} />)}
        </>
    );
}

const styles = StyleSheet.create({
    layer: { pointerEvents: 'none', zIndex: 60 },
    coin: { position: 'absolute', left: 0, top: 0 },
    floater: { position: 'absolute', width: 80, alignItems: 'center' },
    plus: { fontFamily: FONT.bold, fontSize: 26, lineHeight: 32, color: HONEST.goldLight },
    pill: { paddingHorizontal: 12, borderRadius: 20, backgroundColor: `${HONEST.voidDeep}e6` },
    cards: { position: 'absolute', left: 16, right: 16, gap: 10 },
});

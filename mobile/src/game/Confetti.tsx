import { useEffect, useMemo } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useSharedValue, withTiming, type SharedValue } from 'react-native-reanimated';
import { useStill } from './settings';
import { CONFETTI } from '@/theme/tokens';
import { seeded } from '@/ui/geometry';

interface Piece { angle: number; speed: number; spin: number; size: number; color: string; round: boolean }

const LIFE = 2400;
const GRAVITY = 620;

function Bit({ piece, clock, x, y }: { piece: Piece; clock: SharedValue<number>; x: number; y: number }) {
    const style = useAnimatedStyle(() => {
        const t = (clock.value * LIFE) / 1000;
        const slow = (1 - Math.exp(-1.6 * t)) / 1.6;
        return {
            opacity: clock.value === 0 || clock.value === 1 ? 0 : Math.min(1, (1 - clock.value) * 3),
            transform: [
                { translateX: x + Math.cos(piece.angle) * piece.speed * slow },
                { translateY: y + Math.sin(piece.angle) * piece.speed * slow - 220 * slow + (GRAVITY * t * t) / 2.6 },
                { rotate: `${piece.spin * t}deg` },
                { scaleY: Math.cos(piece.spin * t * 0.03) },
            ],
        };
    });
    return <Animated.View style={[styles.bit, { width: piece.size, height: piece.round ? piece.size : piece.size / 2, borderRadius: piece.round ? piece.size : 1, backgroundColor: piece.color }, style]} />;
}

/**
 * HONEST-coloured confetti. Change `burst` to fire it again; 0 means not yet.
 * One clock drives every piece on the UI thread. Nothing moves with reduced motion.
 */
export function Confetti({ burst, count = 40, x, y }: { burst: number; count?: number; x?: number; y?: number }) {
    const { width, height } = useWindowDimensions();
    const still = useStill();
    const clock = useSharedValue(0);
    const pieces = useMemo(() => {
        const next = seeded(burst * 97 + 11);
        return Array.from({ length: count }, (): Piece => ({ angle: next() * Math.PI * 2, speed: 160 + next() * 460, spin: (next() - 0.5) * 900, size: 6 + next() * 7, color: CONFETTI[Math.floor(next() * CONFETTI.length)], round: next() > 0.75 }));
    }, [burst, count]);
    useEffect(() => {
        if (!burst || still) return;
        clock.value = 0;
        clock.value = withTiming(1, { duration: LIFE, easing: Easing.linear });
    }, [burst, clock, still]);
    if (!burst || still) return null;
    return (
        <View style={[StyleSheet.absoluteFill, styles.layer]} aria-hidden accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
            {pieces.map((piece, i) => <Bit key={i} piece={piece} clock={clock} x={x ?? width / 2} y={y ?? height * 0.4} />)}
        </View>
    );
}

const styles = StyleSheet.create({
    layer: { pointerEvents: 'none', overflow: 'hidden', zIndex: 50 },
    bit: { position: 'absolute', left: 0, top: 0 },
});

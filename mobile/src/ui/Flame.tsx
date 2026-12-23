import { useEffect } from 'react';
import Animated, { Easing, useAnimatedStyle, useSharedValue, withRepeat, withTiming } from 'react-native-reanimated';
import { useStill } from '@/game/settings';
import Svg, { Defs, LinearGradient, Path, Stop } from 'react-native-svg';
import { HONEST } from '@/theme/tokens';
import { useSvgId } from './useSvgId';

/** The streak flame. Grey and still when today's post is missing. */
export function Flame({ size = 22, lit = true }: { size?: number; lit?: boolean }) {
    const id = useSvgId();
    const still = useStill() || !lit;
    const flicker = useSharedValue(0);
    useEffect(() => {
        flicker.value = still ? 0 : withRepeat(withTiming(1, { duration: 1100, easing: Easing.inOut(Easing.quad) }), -1, true);
    }, [flicker, still]);
    const style = useAnimatedStyle(() => ({
        transformOrigin: '50% 90%',
        transform: [{ scaleX: 1.03 - flicker.value * 0.06 }, { scaleY: 0.98 + flicker.value * 0.08 }, { rotate: `${flicker.value * 3 - 1.5}deg` }],
    }));
    return (
        <Animated.View style={style}>
            <Svg width={size} height={size} viewBox="0 0 24 24">
                <Defs>
                    <LinearGradient id={id} x1="0" y1="1" x2="0" y2="0">
                        <Stop offset="0" stopColor={lit ? HONEST.amber : HONEST.silverShadow} />
                        <Stop offset="0.65" stopColor={lit ? HONEST.gold : HONEST.silverMid} />
                        <Stop offset="1" stopColor={lit ? HONEST.goldPale : HONEST.silver} />
                    </LinearGradient>
                </Defs>
                <Path d="M12 1.5 C15 6.5 20 9 20 15 A8 8 0 0 1 4 15 C4 10.5 7.2 8.3 8 4.5 C10 7.5 11 9 12 9.8 C12.8 7.4 12.9 4.4 12 1.5 Z" fill={`url(#${id})`} />
                <Path d="M12 12 C13.6 14 15 15.2 15 17.2 A3 3 0 0 1 9 17.2 C9 15.4 10.6 14.2 12 12 Z" fill={lit ? HONEST.goldPale : HONEST.silver} fillOpacity={0.85} />
            </Svg>
        </Animated.View>
    );
}

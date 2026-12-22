import { View } from 'react-native';
import Svg, { Defs, G, LinearGradient, Path, Stop } from 'react-native-svg';
import { useTheme } from '@/theme/ThemeProvider';
import { HONEST } from '@/theme/tokens';
import { P_PATH, P_TRANSFORM, STARBURST_PATH, STARBURST_TRANSFORM } from './brandPaths';
import { useSvgId } from './useSvgId';

/** The approved PowerBase mark, on dark only (docs/DESIGN.md §10). */
export function LogoMark({ size = 38 }: { size?: number }) {
    const id = useSvgId();
    return (
        <Svg width={size} height={size} viewBox="80 40 380 380" accessible accessibilityRole="image" accessibilityLabel="PowerBase">
            <Defs>
                <LinearGradient id={`${id}m`} x1="0" y1="1" x2="0" y2="0">
                    <Stop offset="0.03" stopColor={HONEST.goldDeep} />
                    <Stop offset="0.35" stopColor={HONEST.goldMetal2} />
                    <Stop offset="0.6" stopColor={HONEST.gold} />
                    <Stop offset="0.8" stopColor={HONEST.goldLight} />
                    <Stop offset="1" stopColor={HONEST.gold} />
                </LinearGradient>
                <LinearGradient id={`${id}f`} x1="0" y1="1" x2="1" y2="0">
                    <Stop offset="0" stopColor={HONEST.goldMetal2} />
                    <Stop offset="0.6" stopColor={HONEST.gold} />
                    <Stop offset="0.85" stopColor={HONEST.goldPale} />
                    <Stop offset="1" stopColor={HONEST.gold} />
                </LinearGradient>
            </Defs>
            <G transform={STARBURST_TRANSFORM}><Path d={STARBURST_PATH} fill={`url(#${id}f)`} /></G>
            <G transform={P_TRANSFORM}><Path d={P_PATH} fillRule="evenodd" fill={`url(#${id}m)`} /></G>
        </Svg>
    );
}

/** The mark in a top bar: bare on Night, on a dark tile on Day. */
export function LogoTile({ size = 38 }: { size?: number }) {
    const { mode } = useTheme();
    if (mode === 'night') return <LogoMark size={size} />;
    return <View style={{ backgroundColor: HONEST.void, borderRadius: 10, padding: 3 }}><LogoMark size={size - 6} /></View>;
}

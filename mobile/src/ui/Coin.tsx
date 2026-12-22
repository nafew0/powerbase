import Svg, { Circle, Defs, LinearGradient, Path, Stop } from 'react-native-svg';
import { HONEST } from '@/theme/tokens';
import { useSvgId } from './useSvgId';

export function Coin({ size = 22 }: { size?: number }) {
    const id = useSvgId();
    return (
        <Svg width={size} height={size} viewBox="0 0 24 24">
            <Defs>
                <LinearGradient id={id} x1="0" y1="1" x2="1" y2="0">
                    <Stop offset="0" stopColor={HONEST.goldMetal1} /><Stop offset="0.4" stopColor={HONEST.goldMetal2} /><Stop offset="0.7" stopColor={HONEST.goldLight} /><Stop offset="1" stopColor={HONEST.gold} />
                </LinearGradient>
            </Defs>
            <Circle cx={12} cy={12} r={11} fill={`url(#${id})`} />
            <Circle cx={12} cy={12} r={8} fill="none" stroke={HONEST.goldMetal1} strokeOpacity={0.45} strokeWidth={1.2} />
            <Path d="M12 7.2 L13.3 10.7 L16.8 12 L13.3 13.3 L12 16.8 L10.7 13.3 L7.2 12 L10.7 10.7 Z" fill={HONEST.goldMetal1} fillOpacity={0.6} />
        </Svg>
    );
}

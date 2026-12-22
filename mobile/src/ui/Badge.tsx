import type { ReactNode } from 'react';
import Svg, { Circle, Defs, LinearGradient, Path, Polygon, RadialGradient, Stop } from 'react-native-svg';
import { HONEST } from '@/theme/tokens';
import { starPoints } from './geometry';
import { useSvgId } from './useSvgId';

const H = HONEST;
const METAL = {
    gold: [H.goldMetal1, H.goldMetal2, H.goldLight, H.gold],
    silver: [H.silverShadow, H.silverMid, H.starlight, H.silver],
    bronze: [H.goldMetal1, H.emberwood, H.goldFrontier, H.trail],
    streak: [H.nebulaDeep, H.amber, H.goldLight, H.gold],
    star: [H.nebulaDeep, H.nebulaGlow, H.nebulaTint, H.nebulaGlow],
    verified: [H.goldMetal1, H.goldMetal2, H.goldLight, H.gold],
    invited: [H.nebulaDeep, H.nebulaHaze, H.nebulaTint, H.nebulaGlow],
    holder: [H.goldMetal1, H.goldMetal2, H.goldLight, H.gold],
} as const;

export type BadgeKind = keyof typeof METAL;

const LABEL: Record<BadgeKind, string> = {
    gold: 'Gold badge',
    silver: 'Silver badge',
    bronze: 'Bronze badge',
    streak: 'Streak badge',
    star: 'Achievement',
    verified: 'Verified',
    invited: 'Invited by Dylan',
    holder: 'Badge holder',
};

/** The same medals as the web's src/ui/Badge.tsx. */
export function Badge({ kind, size = 40 }: { kind: BadgeKind; size?: number }) {
    const id = useSvgId();
    const [shadow, mid, light, base] = METAL[kind];
    const metal = `url(#${id}i)`;
    const icon: Partial<Record<BadgeKind, ReactNode>> = {
        verified: <Path d="M21 33 l7 7 l15 -16" fill="none" stroke={H.success} strokeWidth={5} strokeLinecap="round" strokeLinejoin="round" />,
        streak: <Path d="M32 15 C36 23 44 26 44 36 A12 12 0 0 1 20 36 C20 29 25 26 26 20 C29 25 30 27 32 28 C33 24 33 20 32 15 Z" fill={metal} />,
        holder: <><Path d="M32 14 L46 19 V31 C46 40 40 46 32 50 C24 46 18 40 18 31 V19 Z" fill={metal} /><Polygon points={starPoints(32, 31, 7, 3, 5)} fill={H.void} opacity={0.75} /></>,
        invited: <Polygon points={starPoints(32, 32, 15, 6, 4)} fill={H.nebulaTint} />,
    };
    return (
        <Svg width={size} height={size} viewBox="0 0 64 64" accessible accessibilityRole="image" accessibilityLabel={LABEL[kind]}>
            <Defs>
                <LinearGradient id={`${id}r`} x1="0" y1="1" x2="1" y2="0">
                    <Stop offset="0" stopColor={shadow} /><Stop offset="0.45" stopColor={mid} /><Stop offset="0.7" stopColor={light} /><Stop offset="1" stopColor={base} />
                </LinearGradient>
                <LinearGradient id={`${id}i`} x1="0" y1="1" x2="0" y2="0">
                    <Stop offset="0" stopColor={mid} /><Stop offset="0.6" stopColor={base} /><Stop offset="1" stopColor={light} />
                </LinearGradient>
                <RadialGradient id={`${id}f`} cx="35%" cy="30%" r="80%">
                    <Stop offset="0" stopColor={H.void3} /><Stop offset="1" stopColor={H.voidDeep} />
                </RadialGradient>
            </Defs>
            <Circle cx={32} cy={32} r={30} fill={`url(#${id}r)`} />
            <Circle cx={32} cy={32} r={24} fill={`url(#${id}f)`} />
            {icon[kind] ?? <Polygon points={starPoints(32, 32, 15, 6.5)} fill={metal} />}
            <Path d="M12 22 A22 22 0 0 1 30 8" fill="none" stroke={H.starlight} strokeOpacity={0.4} strokeWidth={2} strokeLinecap="round" />
        </Svg>
    );
}

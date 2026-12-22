import { View } from 'react-native';
import Svg, { Circle, Defs, RadialGradient, Stop } from 'react-native-svg';
import { PLANETS } from '@/ui/planets';
import { useSvgId } from '@/ui/useSvgId';

const LEAGUE: Record<string, number> = { esmg: 1, sflbl: 0, dfwbl: 2, mibl: 3 };

/** Each league has its own planet. New leagues get a gold one. */
export function LeaguePlanet({ slug, size }: { slug: string; size: number }) {
    const id = useSvgId();
    const [light, mid, dark] = PLANETS[LEAGUE[slug] ?? 6];
    return (
        <View aria-hidden accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
            <Svg width={size} height={size}>
                <Defs><RadialGradient id={id} cx="32%" cy="28%" r="85%"><Stop offset="0" stopColor={light} /><Stop offset="0.45" stopColor={mid} /><Stop offset="1" stopColor={dark} /></RadialGradient></Defs>
                <Circle cx={size / 2} cy={size / 2} r={size / 2} fill={`url(#${id})`} />
            </Svg>
        </View>
    );
}

import { StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, Defs, RadialGradient, Stop } from 'react-native-svg';
import { FONT } from '@/theme/fonts';
import { useTheme } from '@/theme/ThemeProvider';
import { HONEST } from '@/theme/tokens';
import { PLANETS, planetIndex } from './planets';
import { useSvgId } from './useSvgId';

export const RING = { gold: HONEST.gold, silver: HONEST.silver, bronze: HONEST.goldFrontier } as const;

export type Ring = keyof typeof RING;

interface PlanetProps {
    name: string;
    size?: number;
    /** The member's best badge this week. */
    ring?: Ring;
}

/** A member without a photo. The colour comes from the name, so it never changes. */
export function Planet({ name, size = 44, ring }: PlanetProps) {
    const { colors } = useTheme();
    const id = useSvgId();
    const [light, mid, dark] = PLANETS[planetIndex(name)];
    const initials = name.trim().split(/\s+/).slice(0, 2).map(part => part[0]?.toUpperCase() ?? '').join('');
    return (
        <View
            accessible
            accessibilityRole="image"
            accessibilityLabel={ring ? `${name}, ${ring} badge this week` : name}
            style={ring && { padding: 2, margin: -3.5, borderWidth: 1.5, borderRadius: size, borderColor: RING[ring], backgroundColor: colors.bg }}
        >
            <Svg width={size} height={size}>
                <Defs>
                    <RadialGradient id={id} cx="30%" cy="22%" r="85%">
                        <Stop offset="0" stopColor={light} />
                        <Stop offset="0.42" stopColor={mid} />
                        <Stop offset="1" stopColor={dark} />
                    </RadialGradient>
                </Defs>
                <Circle cx={size / 2} cy={size / 2} r={size / 2} fill={`url(#${id})`} />
            </Svg>
            <View style={styles.center}>
                <Text allowFontScaling={false} style={[styles.initials, { fontSize: size * 0.36, lineHeight: size * 0.5 }]}>{initials}</Text>
            </View>
        </View>
    );
}

const styles = StyleSheet.create({
    center: { ...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'center' },
    initials: { fontFamily: FONT.displayBold, color: HONEST.starlight, textShadowColor: HONEST.voidDeep, textShadowOffset: { width: 0, height: 1 }, textShadowRadius: 3 },
});

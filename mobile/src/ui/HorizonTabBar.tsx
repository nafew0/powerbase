import { useEffect } from 'react';
import { Pressable, StyleSheet, useWindowDimensions, View, type PressableProps } from 'react-native';
import { TabTrigger, type TabTriggerSlotProps } from 'expo-router/ui';
import { Bell, CircleUserRound, HandHelping, House, Orbit, type LucideIcon } from './icons';
import Animated, { Easing, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { useStill } from '@/game/settings';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Defs, LinearGradient, Path, Stop } from 'react-native-svg';
import { tap } from '@/game/haptics';
import { useTheme } from '@/theme/ThemeProvider';
import { DURATION, EASE_OUT, HONEST } from '@/theme/tokens';
import { HORIZON, horizonY, tabCenter } from './geometry';
import { Spark } from './Spark';
import { Txt } from './Txt';
import { useSvgId } from './useSvgId';

export const TABS = [
    { name: 'home', href: '/', label: 'Home', icon: House },
    { name: 'directory', href: '/directory', label: 'Directory', icon: Orbit },
    { name: 'requests', href: '/requests', label: 'Requests', icon: HandHelping },
    { name: 'alerts', href: '/alerts', label: 'Alerts', icon: Bell },
    { name: 'me', href: '/me', label: 'Me', icon: CircleUserRound },
] as const;

const SPARK = 26;

/** Room a screen leaves at the bottom so nothing hides behind the horizon. */
export function useTabBarSpace(): number {
    return HORIZON.height + useSafeAreaInsets().bottom;
}

function TabButton({ icon: Icon, label, lift, count, isFocused, onPress, ...props }: TabTriggerSlotProps & { icon: LucideIcon; label: string; lift: number; count?: number }) {
    const { colors } = useTheme();
    const ink = isFocused ? colors.accentText : colors.faint;
    return (
        <Pressable
            {...(props as PressableProps)}
            onPress={event => { tap(); onPress?.(event); }}
            accessibilityRole="tab"
            accessibilityState={{ selected: isFocused }}
            accessibilityLabel={count ? `${label}, ${count} unread` : label}
            style={[styles.tab, { transform: [{ translateY: lift }] }]}
        >
            <View><Icon size={22} strokeWidth={1.6} color={ink} />{Boolean(count) && <View style={[styles.dot, { borderColor: colors.well }]} />}</View>
            <Txt v="tab" style={{ color: ink }}>{label}</Txt>
        </Pressable>
    );
}

/** The tab bar as a planet's horizon. The spark glides along it to the active tab. */
export function HorizonTabBar({ active, counts = {} }: { active: number; counts?: Partial<Record<(typeof TABS)[number]['name'], number>> }) {
    const { colors } = useTheme();
    const { width } = useWindowDimensions();
    const { bottom } = useSafeAreaInsets();
    const id = useSvgId();
    const still = useStill();
    const position = useSharedValue(tabCenter(active));
    const height = HORIZON.height + bottom;
    const curve = `M0 ${HORIZON.edge} Q${width / 2} ${HORIZON.control} ${width} ${HORIZON.edge}`;
    const at = tabCenter(active);

    useEffect(() => {
        position.value = still ? at : withTiming(at, { duration: DURATION.reveal, easing: Easing.bezier(...EASE_OUT) });
    }, [at, position, still]);

    const spark = useAnimatedStyle(() => ({
        transform: [{ translateX: position.value * width - SPARK / 2 }, { translateY: horizonY(position.value) - SPARK / 2 }],
    }));

    return (
        <View style={[styles.bar, { height }]} accessibilityRole="tablist">
            <Svg width={width} height={height} style={styles.shape}>
                <Defs>
                    <LinearGradient id={id} x1="0" y1="0" x2="1" y2="0">
                        <Stop offset="0" stopColor={HONEST.gold} stopOpacity={0.12} />
                        <Stop offset={Math.max(0.02, at - 0.16)} stopColor={HONEST.gold} stopOpacity={0.3} />
                        <Stop offset={at} stopColor={colors.spark} stopOpacity={1} />
                        <Stop offset={Math.min(0.98, at + 0.16)} stopColor={HONEST.gold} stopOpacity={0.3} />
                        <Stop offset="1" stopColor={HONEST.gold} stopOpacity={0.12} />
                    </LinearGradient>
                </Defs>
                <Path d={`${curve} V${height} H0 Z`} fill={colors.well} />
                <Path d={curve} fill="none" stroke={`url(#${id})`} strokeWidth={1.6} />
            </Svg>
            <Animated.View style={[styles.spark, spark]}><Spark size={SPARK} /></Animated.View>
            <View style={styles.row}>
                {TABS.map((tab, i) => (
                    <TabTrigger key={tab.name} name={tab.name} asChild>
                        <TabButton icon={tab.icon} label={tab.label} count={counts[tab.name]} lift={horizonY(tabCenter(i)) - horizonY(0.5)} />
                    </TabTrigger>
                ))}
            </View>
        </View>
    );
}

const styles = StyleSheet.create({
    bar: { position: 'absolute', left: 0, right: 0, bottom: 0 },
    shape: { position: 'absolute', left: 0, top: 0 },
    spark: { position: 'absolute', left: 0, top: 0, pointerEvents: 'none' },
    row: { flexDirection: 'row', paddingTop: 28 },
    dot: { position: 'absolute', right: -3, top: -2, width: 12, height: 12, borderRadius: 6, borderWidth: 2, backgroundColor: HONEST.nebulaRose },
    tab: { flex: 1, minHeight: 52, alignItems: 'center', gap: 3, paddingTop: 4 },
});

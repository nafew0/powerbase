import { useEffect, useRef, type ReactNode } from 'react';
import { BackHandler, Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import Animated, { FadeIn, FadeOut } from 'react-native-reanimated';
import Svg, { Defs, RadialGradient, Rect, Stop } from 'react-native-svg';
import { NightTheme } from '@/theme/ThemeProvider';
import { HONEST } from '@/theme/tokens';
import { Sky } from '@/ui/Sky';
import { useSvgId } from '@/ui/useSvgId';
import { useStill } from '../settings';

const TAP_GUARD_MS = 700; // a tap meant for the page underneath does not close it

/** The night a big moment happens in. A tap anywhere, or Back on Android, moves on. */
export function Backdrop({ onTap, glow, children }: { onTap: () => void; glow: 'ember' | 'nebula'; children: ReactNode }) {
    const { width, height } = useWindowDimensions();
    const still = useStill();
    const id = useSvgId();
    const opened = useRef(Date.now());
    const tap = useRef(onTap);
    tap.current = onTap;
    useEffect(() => {
        const back = BackHandler.addEventListener('hardwareBackPress', () => { tap.current(); return true; });
        return () => back.remove();
    }, []);
    return (
        <NightTheme><Animated.View accessibilityViewIsModal entering={still ? undefined : FadeIn.duration(420)} exiting={still ? undefined : FadeOut.duration(300)} style={[StyleSheet.absoluteFill, { zIndex: 80, backgroundColor: HONEST.voidDeep }]}>
            <StatusBar style="light" />
            <Svg width={width} height={height} style={StyleSheet.absoluteFill}>
                <Defs>
                    <RadialGradient id={id} cx="50%" cy={glow === 'ember' ? '38%' : '100%'} rx="90%" ry="62%">
                        <Stop offset="0" stopColor={glow === 'ember' ? HONEST.trail : HONEST.nebulaGlow} stopOpacity={0.55} />
                        <Stop offset="0.45" stopColor={HONEST.nebulaDeep} stopOpacity={1} />
                        <Stop offset="1" stopColor={HONEST.voidDeep} stopOpacity={1} />
                    </RadialGradient>
                </Defs>
                <Rect width={width} height={height} fill={`url(#${id})`} />
            </Svg>
            <View style={StyleSheet.absoluteFill}><Sky strength={0.7} seed={161} /></View>
            <Pressable accessible={false} onPress={() => { if (Date.now() - opened.current > TAP_GUARD_MS) onTap(); }} style={{ flex: 1 }}>{children}</Pressable>
        </Animated.View></NightTheme>
    );
}

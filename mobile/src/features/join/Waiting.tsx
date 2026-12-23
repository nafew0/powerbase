import { useEffect, useState } from 'react';
import { AppState, Pressable, StyleSheet, View } from 'react-native';
import { router } from 'expo-router';
import Animated, { Easing, useAnimatedStyle, useSharedValue, withRepeat, withTiming } from 'react-native-reanimated';
import { useStill } from '@/game/settings';
import Svg, { Circle } from 'react-native-svg';
import { memberStatus } from '@/api/join';
import { PushPrompt } from '@/features/inbox/PushPrompt';
import { useSession } from '@/session/SessionProvider';
import { HONEST } from '@/theme/tokens';
import { Avatar } from '@/ui/Avatar';
import { Button } from '@/ui/Button';
import { Page } from '@/ui/Page';
import { Spark } from '@/ui/Spark';
import { Txt } from '@/ui/Txt';

const SIZE = 270;

function Orbit({ name, url }: { name: string; url: string | null }) {
    const still = useStill();
    const turn = useSharedValue(0);
    useEffect(() => {
        turn.value = still ? 0 : withRepeat(withTiming(1, { duration: 16000, easing: Easing.linear }), -1);
    }, [still, turn]);
    const outer = useAnimatedStyle(() => ({ transform: [{ rotate: `${turn.value * 360}deg` }] }));
    const inner = useAnimatedStyle(() => ({ transform: [{ rotate: `${turn.value * -360}deg` }] }));
    return (
        <View style={styles.orbit}>
            <Svg width={SIZE} height={SIZE} style={StyleSheet.absoluteFill}>
                <Circle cx={SIZE / 2} cy={SIZE / 2} r={122} fill="none" stroke={HONEST.gold} strokeOpacity={0.25} />
                <Circle cx={SIZE / 2} cy={SIZE / 2} r={82} fill="none" stroke={HONEST.gold} strokeOpacity={0.4} strokeDasharray={[3, 7]} />
            </Svg>
            <Animated.View style={[StyleSheet.absoluteFill, outer]}><View style={{ position: 'absolute', left: 0, top: SIZE / 2 - 13 }}><Spark size={26} /></View></Animated.View>
            <Animated.View style={[StyleSheet.absoluteFill, inner]}><View style={[styles.moon, { left: SIZE / 2 + 75, top: SIZE / 2 - 7 }]} /></Animated.View>
            <Avatar name={name} url={url} size={96} />
        </View>
    );
}

export function Waiting({ declined }: { declined: boolean }) {
    const { me, userId, application, refresh, signOut } = useSession();
    const [checking, setChecking] = useState(false);

    // Same rhythm as the web: look every five seconds while the page is open.
    useEffect(() => {
        if (declined || !userId) return;
        const timer = setInterval(async () => {
            if (AppState.currentState !== 'active') return;
            const status = await memberStatus(userId).catch(() => null);
            if (status && status !== 'pending') void refresh();
        }, 5000);
        return () => clearInterval(timer);
    }, [declined, refresh, userId]);

    const name = me?.display_name ?? 'You';
    return (
        <Page seed={21} footer={<>
            {!declined && <Button title="Check now" busy={checking} onPress={async () => { setChecking(true); await refresh(); setChecking(false); }} />}
            <Button title={declined ? 'Read the community rules' : 'Read while you wait'} kind="secondary" onPress={() => router.push('/library')} />
            <Button title="Sign out" kind="ghost" onPress={() => void signOut()} />
        </>}>
            <Orbit name={name} url={me?.avatar_url ?? null} />
            <Txt v="title" accessibilityRole="header" style={styles.center}>{declined ? 'Your application was declined' : 'Your application is with Dylan and Lexi'}</Txt>
            <Txt v="lead" color="muted" style={styles.center}>
                {declined ? application?.reason || "We can't approve your application at this time." : "They read every one. This screen opens PowerBase by itself when you're approved, and you'll get an email either way."}
            </Txt>
            <Pressable accessibilityRole="button" onPress={() => router.push('/delete-account')} style={{ minHeight: 44, justifyContent: 'center', alignSelf: 'center' }}><Txt v="small" color="faint">Delete my account</Txt></Pressable>
            {!declined && <PushPrompt text="Want to know the moment they answer?" action="Tell me when I'm approved" />}
        </Page>
    );
}

const styles = StyleSheet.create({
    orbit: { width: SIZE, height: SIZE, alignSelf: 'center', alignItems: 'center', justifyContent: 'center' },
    moon: { position: 'absolute', width: 14, height: 14, borderRadius: 7, backgroundColor: HONEST.nebulaGlow },
    center: { textAlign: 'center' },
});
